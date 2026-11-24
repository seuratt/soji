import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { prisma } from "@/lib/prisma";
import { runMigrations } from "@/lib/migrate";
import { getAppAdminActor } from "@/lib/admin/app-access";
import { editSubscriber, forceDowngrade, giveCredit, grantTestPlan } from "./subscriber-actions";
import { restoreFounderSeat, saveAppSettings } from "./app-actions";
import { GET as exportFounders } from "@/app/api/admin/pro-waitlist/route";

vi.mock("@/auth", () => ({ auth: vi.fn(async () => session) }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));

let session: { user: { id?: string; email?: string } } | null;
function form(values: Record<string, string> = {}) {
  const data = new FormData();
  for (const [key, value] of Object.entries(values)) data.set(key, value);
  return data;
}

describe.skipIf(process.env.SOJI_APP123_MYSQL_TEST !== "1")("APP-123 isolated MySQL", () => {
  let local = false;
  let account: { id: string; email: string };
  let support: { id: string; email: string };
  let manager: { id: string; email: string };
  let billing: { id: string; email: string };
  const direct = (user: typeof support) => { session = { user }; };

  beforeAll(async () => {
    const url = new URL(process.env.DATABASE_URL ?? "");
    if (url.protocol !== "mysql:" || url.hostname !== "127.0.0.1" || url.pathname !== "/soji_app123_test" || process.env.APP_DB !== "mysql") {
      throw new Error("Use only the isolated local soji_app123_test database in MySQL mode");
    }
    local = true;
    account = await prisma.academyLearner.create({ data: { email: "client123@example.test", name: "Client" } });
    await prisma.proProfile.create({ data: { accountId: account.id, headline: "Original" } });
    support = await prisma.user.create({ data: { email: "support123@example.test", password: "fixture", appAdminCapabilities: ["support:operate"] } });
    manager = await prisma.user.create({ data: { email: "manager123@example.test", password: "fixture", appAdminCapabilities: ["accounts:manage", "pilot:admin"] } });
    billing = await prisma.user.create({ data: { email: "billing123@example.test", password: "fixture", appAdminCapabilities: ["billing:read", "billing:write"] } });
  });

  beforeEach(async () => {
    session = null;
    await prisma.adminAccessLog.deleteMany();
    await prisma.subEvent.deleteMany();
    await prisma.academyLearner.update({
      where: { id: account.id },
      data: { name: "Client", plan: "FREE", creditMonths: 0, checkoutRef: null, stripeSubId: null, deletedAt: null, proGrantEndsAt: null },
    });
    await prisma.proGrant.deleteMany({ where: { accountId: account.id } });
    await prisma.proProfile.update({ where: { accountId: account.id }, data: { headline: "Original" } });
  });

  afterAll(async () => {
    if (!local) return;
    await prisma.adminAccessLog.deleteMany();
    await prisma.subEvent.deleteMany();
    await prisma.proProfile.deleteMany({ where: { accountId: account?.id ?? "" } });
    await prisma.academyLearner.deleteMany({ where: { id: account?.id ?? "" } });
    await prisma.user.deleteMany({ where: { email: { in: ["support123@example.test", "manager123@example.test", "billing123@example.test"] } } });
    await prisma.$disconnect();
  });

  it("denies unauthenticated, customer and wrong-capability mutations before any effects", async () => {
    const input = form({ id: account.id, name: "Denied", months: "1" });
    await expect(editSubscriber(input)).rejects.toThrow("NEXT_REDIRECT");
    direct(account);
    await expect(grantTestPlan(input)).rejects.toThrow("NEXT_HTTP_ERROR_FALLBACK;404");
    direct(support);
    await expect(editSubscriber(input)).rejects.toThrow("NEXT_HTTP_ERROR_FALLBACK;404");
    await expect(forceDowngrade(input)).rejects.toThrow("NEXT_HTTP_ERROR_FALLBACK;404");
    await expect(giveCredit(input)).rejects.toThrow("NEXT_HTTP_ERROR_FALLBACK;404");
    await expect(saveAppSettings(form())).rejects.toThrow("NEXT_HTTP_ERROR_FALLBACK;404");
    expect(await prisma.academyLearner.findUnique({ where: { id: account.id } })).toMatchObject({ name: "Client", plan: "FREE", creditMonths: 0 });
    expect(await prisma.adminAccessLog.count()).toBe(0);
    expect(await prisma.subEvent.count()).toBe(0);
  });

  it("uses explicit live grants and ties the session to the stable current admin identity", async () => {
    const row = await prisma.user.create({ data: { email: "no-grant123@example.test", password: "fixture" } });
    try {
      expect((await getAppAdminActor(row))?.capabilities.size).toBe(0);
      expect(await getAppAdminActor({ id: row.id, email: support.email })).toBeNull();
      await prisma.user.update({ where: { id: row.id }, data: { appAdminCapabilities: ["support:operate", "unsupported"] } });
      expect([...(await getAppAdminActor(row))!.capabilities]).toEqual(["support:operate"]);
      await prisma.user.update({ where: { id: row.id }, data: { appAdminCapabilities: [] } });
      expect((await getAppAdminActor(row))?.capabilities.size).toBe(0);
    } finally {
      await prisma.user.delete({ where: { id: row.id } });
    }
  });

  it("records authorised profile edits, test access and downgrade with stable identifiers", async () => {
    direct(manager);
    await editSubscriber(form({ id: account.id, name: "Corrected", headline: "Corrected headline" }));
    // APP-136: test access is an offered grant (origin TEST), no longer a paying ACTIVE plan.
    await expect(grantTestPlan(form({ id: account.id }))).rejects.toThrow("NEXT_REDIRECT");
    expect(await prisma.academyLearner.findUnique({ where: { id: account.id } })).toMatchObject({ name: "Corrected", plan: "FREE" });
    expect(await prisma.proGrant.findFirst({ where: { accountId: account.id } })).toMatchObject({ origin: "TEST" });
    await prisma.academyLearner.update({ where: { id: account.id }, data: { plan: "ACTIVE" } }); // a legacy test plan
    await forceDowngrade(form({ id: account.id }));
    expect(await prisma.academyLearner.findUnique({ where: { id: account.id } })).toMatchObject({ plan: "FREE" });
    expect(await prisma.proProfile.findUnique({ where: { accountId: account.id } })).toMatchObject({ headline: "Corrected headline" });
    const audit = await prisma.adminAccessLog.findMany({ where: { accountId: account.id } });
    expect(audit.map((row) => row.action).sort()).toEqual(["DOWNGRADE", "EDIT", "EDIT", "TEST_ACCESS"]);
    for (const event of audit) {
      expect(event).toMatchObject({ adminId: manager.id, capability: "accounts:manage", targetType: "ACCOUNT", outcome: "APPLIED" });
      expect(event.reason).toBeTruthy();
    }
    expect(JSON.stringify(audit)).not.toContain("Corrected headline");
  });

  it("keeps billing write separate from account management and protects bulk export", async () => {
    direct(manager);
    const input = form({ id: account.id, months: "2", note: "Private operational note" });
    await expect(giveCredit(input)).rejects.toThrow("NEXT_HTTP_ERROR_FALLBACK;404");
    direct(billing);
    await giveCredit(input);
    expect((await exportFounders()).status).toBe(404);
    expect(await prisma.academyLearner.findUnique({ where: { id: account.id } })).toMatchObject({ creditMonths: 2 });
    const audit = await prisma.adminAccessLog.findFirstOrThrow({ where: { accountId: account.id } });
    expect(audit).toMatchObject({ adminId: billing.id, capability: "billing:write", action: "CREDIT", outcome: "APPLIED" });
    expect(JSON.stringify(audit)).not.toContain("Private operational note");
    direct(manager);
    expect((await exportFounders()).status).toBe(200);
    expect(await prisma.adminAccessLog.findFirst({ where: { targetType: "FOUNDER_LIST" } })).toMatchObject({ adminId: manager.id, action: "EXPORT" });
  });

  it("rolls back account and subscription event when MySQL refuses the audit insert", async () => {
    await prisma.$executeRawUnsafe("ALTER TABLE AdminAccessLog ADD CONSTRAINT app123_reject_audit CHECK (outcome <> 'APPLIED')");
    try {
      direct(manager);
      await expect(editSubscriber(form({ id: account.id, name: "Rollback" }))).rejects.toThrow("app123_reject_audit");
      await expect(grantTestPlan(form({ id: account.id }))).rejects.toThrow("app123_reject_audit");
      direct(billing);
      await expect(giveCredit(form({ id: account.id, months: "3" }))).rejects.toThrow("app123_reject_audit");
      expect(await prisma.academyLearner.findUnique({ where: { id: account.id } })).toMatchObject({ plan: "FREE", name: "Client", creditMonths: 0, proGrantEndsAt: null });
      expect(await prisma.proGrant.count({ where: { accountId: account.id } })).toBe(0);
      expect(await prisma.subEvent.count()).toBe(0);
      expect(await prisma.adminAccessLog.count()).toBe(0);
    } finally {
      await prisma.$executeRawUnsafe("ALTER TABLE AdminAccessLog DROP CHECK app123_reject_audit");
    }
  });


  it("restores a founder seat with a bounded reason and audits the stable operator", async () => {
    const now = new Date();
    const row = await prisma.proWaitlist.create({ data: {
      accountId: account.id, email: account.email, locale: "en", tokenHash: "app123-founder-fixture",
      tokenAt: now, consentAt: now, confirmedAt: now, forfeitedAt: now, wave: 1, seat: 1,
    } });
    try {
      direct(manager);
      await expect(restoreFounderSeat(form({ id: row.id, reason: "arbitrary text" }))).rejects.toMatchObject({ digest: expect.stringContaining("reason_required") });
      expect((await prisma.proWaitlist.findUniqueOrThrow({ where: { id: row.id } })).forfeitedAt).not.toBeNull();
      await expect(restoreFounderSeat(form({ id: row.id, reason: "NOTICE_DELIVERY_FAILURE" }))).rejects.toMatchObject({ digest: expect.stringContaining("restore=restored") });
      expect((await prisma.proWaitlist.findUniqueOrThrow({ where: { id: row.id } })).forfeitedAt).toBeNull();
      expect(await prisma.adminAccessLog.findFirst({ where: { accountId: account.id } })).toMatchObject({
        action: "FOUNDER_RESTORE", adminId: manager.id, reason: "NOTICE_DELIVERY_FAILURE", outcome: "APPLIED",
      });
    } finally {
      await prisma.proWaitlist.delete({ where: { id: row.id } });
    }
  });

  it("bootstraps listed operators once and keeps a later explicit revoke", async () => {
    const row = await prisma.user.create({ data: { email: "Bootstrap123@Example.test", password: "fixture" } });
    const before = process.env.APP_ADMIN_BOOTSTRAP_EMAILS;
    process.env.APP_ADMIN_BOOTSTRAP_EMAILS = " bootstrap123@example.test , not-an-email ";
    try {
      expect((await runMigrations()).ok).toBe(true);
      expect((await getAppAdminActor(row))?.capabilities.size).toBe(6);
      await prisma.user.update({ where: { id: row.id }, data: { appAdminCapabilities: [] } });
      expect((await runMigrations()).ok).toBe(true);
      expect((await getAppAdminActor(row))?.capabilities.size).toBe(0);
      expect((await getAppAdminActor(manager))?.capabilities.has("billing:write")).toBe(false);
    } finally {
      process.env.APP_ADMIN_BOOTSTRAP_EMAILS = before;
      await prisma.user.delete({ where: { id: row.id } });
    }
  });

  it("runs the additive migration on an old audit and operator row and skips it on retry", async () => {
    await prisma.adminAccessLog.create({ data: { adminEmail: "legacy@example.test", accountId: account.id, action: "VIEW" } });
    const fields = ["adminId", "targetType", "capability", "reason", "outcome"];
    for (const field of fields) await prisma.$executeRawUnsafe(`ALTER TABLE AdminAccessLog DROP COLUMN \`${field}\``);
    await prisma.$executeRawUnsafe("ALTER TABLE User DROP COLUMN appAdminCapabilities");
    const first = await runMigrations();
    expect(first.ok, first.error).toBe(true);
    const names = ["User.appAdminCapabilities", ...fields.map((f) => `AdminAccessLog.${f}`)];
    expect(first.applied).toEqual(expect.arrayContaining(names));
    expect((await runMigrations()).skipped).toEqual(expect.arrayContaining(names));
    expect(await prisma.adminAccessLog.findFirst({ where: { adminEmail: "legacy@example.test" } })).toMatchObject({ targetType: "ACCOUNT", adminId: null, outcome: null });
    expect((await getAppAdminActor(manager))?.capabilities.size).toBe(0);
  });
});

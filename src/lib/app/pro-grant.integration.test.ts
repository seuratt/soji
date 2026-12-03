import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { hashPassword } from "@/lib/academy/crypto";
import type { MailMessage } from "@/lib/mail/transactional";
import { prisma } from "@/lib/prisma";

/**
 * APP-136 · offered PRO on both backends. scripts/test-integration.sh runs it twice:
 *   MySQL: APP_DB=mysql, isolated soji_app136_test. PostgreSQL: APP_DB=supabase, local Supabase stack + local MySQL bridge.
 */
type Identity = { id: string; email: string };
let operator: Identity | null = null;
const sent: MailMessage[] = [];
vi.mock("@/auth", () => ({ auth: vi.fn(async () => operator ? { user: operator } : null) }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/lib/mail/transactional", () => ({
  providerFromEnv: () => "dev",
  sendTransactional: vi.fn(async (message: MailMessage) => { sent.push(message); return { ok: true, provider: "dev", id: "local" }; }),
}));

const postgres = process.env.APP_DB === "supabase";
const mod = async () => ({
  db: await import("./db"),
  actions: await import("@/app/admin/subscriber-actions"),
  invites: await import("./invitations"),
  seats: await import("./seats"),
  ent: await import("./entitlements"),
  file: await import("@/lib/admin/subscriber-file"),
  data: await import("./account-data"),
  audit: await import("@/lib/admin/app-audit"),
});
const DAY = 86_400_000;
const PASSWORD = "Offered-PRO-pass-2026!";

describe.skipIf(process.env.SOJI_APP136_TEST !== "1")(`APP-136 offered PRO (${postgres ? "PostgreSQL" : "MySQL"})`, () => {
  const run = randomUUID().slice(0, 8);
  const email = (name: string) => `app136-${name}-${run}@example.test`;
  let m: Awaited<ReturnType<typeof mod>>;
  let manager: Identity;
  let support: Identity;
  const db = () => m.db.appDb();
  const form = (values: Record<string, string>) => {
    const data = new FormData();
    for (const [k, v] of Object.entries(values)) data.set(k, v);
    return data;
  };
  /** The actions answer with a redirect to the file; the outcome is in its query string. */
  const outcome = async (action: Promise<unknown>) => {
    const error = await action.then(() => null, (e: unknown) => e as { digest?: string });
    return error?.digest?.match(/[?&]pro=([a-z_]+)/)?.[1] ?? "no-redirect";
  };
  const setting = (key: string, value: string) => prisma.appSetting.upsert({ where: { key }, create: { key, value }, update: { value } });
  const account = async (name: string, extra: Record<string, unknown> = {}) => db().academyLearner.create({
    data: {
      email: email(name), name, emailVerifiedAt: new Date(), src: "app",
      ...(postgres ? { authUserId: randomUUID() } : { passwordHash: hashPassword(PASSWORD) }), ...extra,
    },
    select: { id: true, email: true },
  });
  const row = (id: string) => db().academyLearner.findUniqueOrThrow({ where: { id } });
  const seats = async () => m.seats.occupiedSeats(db(), new Date(), false);
  const token = () => {
    const value = sent.at(-1)?.text.match(/\/app\/invite#([a-f0-9]{64})/)?.[1];
    if (!value) throw new Error("Missing invite token");
    return value;
  };

  beforeAll(async () => {
    const my = new URL(process.env.DATABASE_URL ?? "");
    if (!["127.0.0.1", "localhost"].includes(my.hostname)) throw new Error("Local MySQL only");
    if (postgres) {
      const pg = new URL(process.env.SUPABASE_DB_URL ?? "");
      if (pg.hostname !== "127.0.0.1" || pg.port !== "55479") throw new Error("Use the local Supabase stack only");
      vi.stubEnv("APP_DB", "supabase");
    } else if (my.pathname !== "/soji_app136_test" || process.env.APP_DB !== "mysql") {
      throw new Error("Use the isolated soji_app136_test database in MySQL mode");
    }
    m = await mod();
    if (m.db.usingAppPostgres() !== postgres) throw new Error("Backend switch did not select the expected database");
    manager = await prisma.user.create({ data: { email: email("manager"), password: "fixture", appAdminCapabilities: ["accounts:manage", "pilot:admin"] }, select: { id: true, email: true } });
    support = await prisma.user.create({ data: { email: email("support"), password: "fixture", appAdminCapabilities: ["support:operate"] }, select: { id: true, email: true } });
    await setting("app_admissions_open", "true");
    await setting("app_seat_cap", "5000");
  });

  beforeEach(() => { operator = manager; sent.length = 0; });

  afterAll(async () => {
    if (!m) return;
    const accounts = await db().academyLearner.findMany({ where: { email: { contains: run } }, select: (postgres ? { id: true, authUserId: true } : { id: true }) as never }) as { id: string; authUserId?: string | null }[];
    if (postgres) {
      const { supabaseAdmin } = await import("@/lib/supabase/admin");
      for (const a of accounts) if (a.authUserId) await supabaseAdmin().auth.admin.deleteUser(a.authUserId).catch(() => {});
    }
    await db().appInvitation.deleteMany({ where: { email: { contains: run } } });
    await db().academyLearner.deleteMany({ where: { email: { contains: run } } });
    await prisma.adminAccessLog.deleteMany({ where: { OR: [{ adminId: { in: [manager?.id, support?.id].filter(Boolean) as string[] } }, { accountId: { in: accounts.map((a) => a.id) } }] } });
    await prisma.user.deleteMany({ where: { email: { contains: run } } });
    await setting("app_seat_cap", "5000");
    vi.unstubAllEnvs();
  });

  it("grants 30 days without touching plan, Stripe or revenue, audited, and only with the capability", async () => {
    const a = await account("grant");
    operator = support;
    await expect(m.actions.grantPro(form({ id: a.id, reason: "Support goodwill" }))).rejects.toThrow("NEXT_HTTP_ERROR_FALLBACK;404");
    operator = manager;
    expect(await outcome(m.actions.grantPro(form({ id: a.id, reason: "x" })))).toBe("invalid");
    const before = Date.now();
    expect(await outcome(m.actions.grantPro(form({ id: a.id, reason: "Support goodwill", ticket: "SA-1234abcd" })))).toBe("granted");

    const saved = await row(a.id);
    expect(saved).toMatchObject({ plan: "FREE", stripeSubId: null, trialUsedAt: null, founderWindowEndsAt: null });
    expect(saved.proGrantEndsAt!.getTime() - before).toBeGreaterThanOrEqual(30 * DAY - 5);
    expect(saved.proGrantEndsAt!.getTime() - Date.now()).toBeLessThanOrEqual(30 * DAY);
    const [grant] = await db().proGrant.findMany({ where: { accountId: a.id } });
    expect(grant).toMatchObject({ origin: "ADMIN", reason: "Support goodwill", ticketRef: "SA-1234abcd", grantedBy: manager.email, revokedAt: null });
    expect(grant.endsAt).toEqual(saved.proGrantEndsAt);
    expect(await db().subEvent.count({ where: { accountId: a.id } })).toBe(0);
    expect(m.ent.getEntitlement(saved, new Date())).toMatchObject({ granted: true, paid: true, plus: false, trialLimited: false });
    await m.audit.afterAuditedWrite();
    expect(await prisma.adminAccessLog.findFirst({ where: { accountId: a.id, action: "PRO_GRANT" } })).toMatchObject({
      adminId: manager.id, capability: "accounts:manage", reason: "PRO_OFFERED", outcome: "APPLIED",
    });
    expect((await seats()).has(a.id)).toBe(true);

    // The file shows it as offered access, separate from the (absent) Stripe relation.
    const file = await m.file.readSubscriberFile(a.id);
    expect(file.accessSummary.label).toMatch(/^PRO oferecido até \d{2}\/\d{2}\/\d{4}$/);
    expect(file.proGrant).toMatchObject({ active: true, conflict: null });
    expect(file.subscription.associated).toBe(false);
  });

  it("expires at the exact instant and frees the seat, keeping the data readable", async () => {
    const a = await account("expiry");
    expect(await outcome(m.actions.grantPro(form({ id: a.id, reason: "Expiry check" })))).toBe("granted");
    const saved = await row(a.id);
    const end = saved.proGrantEndsAt!;
    expect(m.ent.getEntitlement(saved, new Date(end.getTime() - 1)).can("applications", "edit")).toBe(true);
    const after = m.ent.getEntitlement(saved, end);
    // Since 71d5b98 (Pedro, 25/11) every plan tracks applications (the free plan up to 15 active), so edit stays true after the
    // offer ends; the cap is applicationRoom(), not this permission.
    expect([after.granted, after.paid, after.readOnly, after.can("applications", "view"), after.can("applications", "edit")]).toEqual([false, false, true, true, true]);
    expect((await m.seats.occupiedSeats(db(), end, false)).has(a.id)).toBe(false);
  });

  it("refuses accounts with a subscription, trial, checkout or unverified email, and never stacks", async () => {
    const now = Date.now();
    const cases = {
      subscription: await account("sub", { plan: "ACTIVE", stripeSubId: `sub_${run}`, currentPeriodEnd: new Date(now + 10 * DAY) }),
      trial: await account("trial", { plan: "TRIAL", trialEndsAt: new Date(now + 3 * DAY), trialUsedAt: new Date() }),
      checkout: await account("checkout", { checkoutRef: randomUUID() }),
      unverified: await account("unverified", { emailVerifiedAt: null }),
    };
    for (const [expected, a] of Object.entries(cases)) {
      expect([expected, await outcome(m.actions.grantPro(form({ id: a.id, reason: "Should refuse" })))]).toEqual([expected, expected]);
      expect(await db().proGrant.count({ where: { accountId: a.id } })).toBe(0);
    }
    const once = await account("once");
    const results = await Promise.all([1, 2, 3].map(() => outcome(m.actions.grantPro(form({ id: once.id, reason: "Double click" })))));
    expect(results.filter((r) => r === "granted")).toHaveLength(1);
    expect(results.filter((r) => r === "granted_already")).toHaveLength(2);
    expect(await db().proGrant.count({ where: { accountId: once.id } })).toBe(1);
  });

  it("respects the seat cap, also when two operators grant the last seat at the same time", async () => {
    const [x, y] = [await account("cap-x"), await account("cap-y")];
    await setting("app_seat_cap", String((await seats()).size + 1));
    try {
      const results = await Promise.all([x, y].map((a) => outcome(m.actions.grantPro(form({ id: a.id, reason: "Last seat" })))));
      expect(results.sort()).toEqual(["full", "granted"]);
      expect(await db().proGrant.count({ where: { accountId: { in: [x.id, y.id] } } })).toBe(1);
    } finally {
      await setting("app_seat_cap", "5000");
    }
  });

  it("revokes immediately with a mandatory reason and keeps the record for audit", async () => {
    const a = await account("revoke");
    expect(await outcome(m.actions.revokePro(form({ id: a.id, reason: "Nothing running" })))).toBe("none");
    expect(await outcome(m.actions.grantPro(form({ id: a.id, reason: "To revoke" })))).toBe("granted");
    expect(await outcome(m.actions.revokePro(form({ id: a.id, reason: "" })))).toBe("invalid");
    expect(await outcome(m.actions.revokePro(form({ id: a.id, reason: "Abuse report" })))).toBe("revoked");
    const saved = await row(a.id);
    const [grant] = await db().proGrant.findMany({ where: { accountId: a.id } });
    expect(grant).toMatchObject({ revokedBy: manager.email, revokeReason: "Abuse report" });
    expect(saved.proGrantEndsAt).toEqual(grant.revokedAt);
    expect(m.ent.getEntitlement(saved, new Date())).toMatchObject({ granted: false, readOnly: true });
    expect((await seats()).has(a.id)).toBe(false);
    await m.audit.afterAuditedWrite();
    expect(await prisma.adminAccessLog.count({ where: { accountId: a.id, action: "PRO_REVOKE", reason: "PRO_REVOKED" } })).toBe(1);
    // A new offer is allowed after the previous one ended.
    expect(await outcome(m.actions.grantPro(form({ id: a.id, reason: "Second chance" })))).toBe("granted");
  });

  it("internal test access is an offered grant (origin TEST), never a paying ACTIVE plan", async () => {
    const a = await account("test", { emailVerifiedAt: null });
    expect(await outcome(m.actions.grantTestPlan(form({ id: a.id })))).toBe("granted");
    const saved = await row(a.id);
    expect(saved.plan).toBe("FREE");
    expect(await db().proGrant.findFirst({ where: { accountId: a.id } })).toMatchObject({ origin: "TEST", reason: "INTERNAL_TEST" });
    expect(m.ent.getEntitlement(saved, new Date()).granted).toBe(true);
  });

  it("an invitation offer holds a seat, starts at acceptance and is not counted twice", async () => {
    const address = email("invited");
    const issued = await m.invites.issueAppInvitation({ email: address, name: "Invited", locale: "pt" }, { reason: "Pilot guest", ticket: "" });
    expect(issued.status).toBe("created");
    const invite = await db().appInvitation.findUniqueOrThrow({ where: { email: address } });
    expect(invite).toMatchObject({ grantState: "OFFERED", grantDays: 30, grantReason: "Pilot guest", grantBy: manager.email });
    expect(invite.grantUntil).toEqual(invite.expiresAt);
    const held = await seats();
    expect(held.has(`invite:${invite.id}`)).toBe(true);

    // A resend keeps the original seat limit.
    await db().appInvitation.update({ where: { id: invite.id }, data: { delivery: "FAILED", tokenHash: null } });
    expect(await m.invites.resendAppInvitation(invite.id, invite.revision)).toBe("sent");
    expect((await db().appInvitation.findUniqueOrThrow({ where: { id: invite.id } })).grantUntil).toEqual(invite.grantUntil);

    const before = Date.now();
    expect(await m.invites.acceptAppInvitation(token(), PASSWORD, true)).toBe("accepted");
    const accepted = await db().appInvitation.findUniqueOrThrow({ where: { id: invite.id } });
    expect(accepted.grantState).toBe("APPLIED");
    const grant = await db().proGrant.findFirstOrThrow({ where: { accountId: accepted.accountId! } });
    expect(grant).toMatchObject({ origin: "INVITE", invitationId: invite.id, reason: "Pilot guest", grantedBy: manager.email });
    expect(grant.startsAt.getTime()).toBeGreaterThanOrEqual(before - 5);
    expect(grant.endsAt.getTime() - grant.startsAt.getTime()).toBe(30 * DAY);
    const after = await seats();
    expect(after.has(accepted.accountId!)).toBe(true);
    expect(after.has(`invite:${invite.id}`)).toBe(false);
    expect(after.size).toBe(held.size);
  });

  it("an offer lapses after its original limit, is suspended by a conflict and can be withdrawn", async () => {
    // Lapsed: the person accepts after the seat limit; the account is created without PRO.
    const late = email("late");
    await m.invites.issueAppInvitation({ email: late, name: "", locale: "en" }, { reason: "Late guest" });
    await db().appInvitation.update({ where: { email: late }, data: { grantUntil: new Date(Date.now() - 1000) } });
    expect(await m.invites.acceptAppInvitation(token(), PASSWORD, true)).toBe("accepted");
    const lapsed = await db().appInvitation.findUniqueOrThrow({ where: { email: late } });
    expect(lapsed.grantState).toBe("LAPSED");
    expect(await db().proGrant.count({ where: { accountId: lapsed.accountId! } })).toBe(0);

    // Suspended: an existing account started a trial between the invitation and the acceptance.
    const owner = await account("owner");
    await m.invites.issueAppInvitation({ email: owner.email, name: "", locale: "pt" }, { reason: "Existing owner" });
    await db().academyLearner.update({ where: { id: owner.id }, data: { plan: "TRIAL", trialEndsAt: new Date(Date.now() + 5 * DAY), trialUsedAt: new Date() } });
    expect(await m.invites.acceptAppInvitation(token(), "", true, owner.id)).toBe("accepted");
    expect((await db().appInvitation.findUniqueOrThrow({ where: { email: owner.email } })).grantState).toBe("SUSPENDED");
    expect(await db().proGrant.count({ where: { accountId: owner.id } })).toBe(0);

    // Withdrawn: the seat is released and the invitation itself stays valid.
    const guest = email("withdrawn");
    await m.invites.issueAppInvitation({ email: guest, name: "", locale: "es" }, { reason: "Withdraw me" });
    const pending = await db().appInvitation.findUniqueOrThrow({ where: { email: guest } });
    expect((await seats()).has(`invite:${pending.id}`)).toBe(true);
    expect(await m.invites.withdrawInvitationOffer(pending.id)).toBe("withdrawn");
    expect(await m.invites.withdrawInvitationOffer(pending.id)).toBe("changed");
    expect((await seats()).has(`invite:${pending.id}`)).toBe(false);
    expect((await db().appInvitation.findUniqueOrThrow({ where: { id: pending.id } })).tokenHash).not.toBeNull();

    // A subscribed account cannot be offered PRO through an invitation either.
    const paying = await account("paying", { plan: "ACTIVE", stripeSubId: `sub2_${run}`, currentPeriodEnd: new Date(Date.now() + 9 * DAY) });
    expect((await m.invites.issueAppInvitation({ email: paying.email, name: "", locale: "pt" }, { reason: "Not allowed" })).status).toBe("ineligible");
    // A grant on the file waits for a pending invitation offer instead of stacking.
    const waiting = await account("waiting");
    await m.invites.issueAppInvitation({ email: waiting.email, name: "", locale: "pt" }, { reason: "Pending offer" });
    expect(await outcome(m.actions.grantPro(form({ id: waiting.id, reason: "Would stack" })))).toBe("offered");
  });

  it("exports the offered periods without team notes and erases them with the account", async () => {
    const a = await account("erase");
    expect(await outcome(m.actions.grantPro(form({ id: a.id, reason: "Internal note not exported" })))).toBe("granted");
    const exported = await m.data.exportAccount(a.id);
    expect(exported.offeredPro).toHaveLength(1);
    expect(JSON.stringify(exported.offeredPro)).not.toContain("Internal note");
    expect(JSON.stringify(exported.offeredPro)).not.toContain(manager.email);
    await m.data.deleteAccountData(a.id);
    expect(await db().proGrant.count({ where: { accountId: a.id } })).toBe(0);
    expect((await row(a.id)).proGrantEndsAt).toBeNull();
  });

  it("converts old test-plan accounts (ACTIVE without Stripe) into offered PRO with the same end, once", async () => {
    const end = new Date(Date.now() + 12 * DAY);
    const legacy = await account("legacy", { plan: "ACTIVE", currentPeriodEnd: end });
    const paying = await account("legacy-paying", { plan: "ACTIVE", currentPeriodEnd: end, stripeSubId: `sub_legacy_${run}` });
    const digest = await m.actions.convertLegacyTestPlansAction().then(() => "", (e: { digest?: string }) => e.digest ?? "");
    expect(Number(/legacy=(\d+)/.exec(digest)?.[1])).toBeGreaterThanOrEqual(1);
    const saved = await row(legacy.id);
    expect(saved).toMatchObject({ plan: "FREE", currentPeriodEnd: null, proGrantEndsAt: end });
    expect(await db().proGrant.findFirst({ where: { accountId: legacy.id } })).toMatchObject({ origin: "TEST", reason: "LEGACY_TEST_PLAN", endsAt: end });
    expect(m.ent.getEntitlement(saved, new Date())).toMatchObject({ granted: true, paid: true });
    expect((await row(paying.id)).plan).toBe("ACTIVE"); // a real subscription is never touched
    const { convertLegacyTestPlans } = await import("./pro-grant");
    await convertLegacyTestPlans(manager.email);
    expect(await db().proGrant.count({ where: { accountId: legacy.id } })).toBe(1);
    await m.audit.afterAuditedWrite();
    expect(await prisma.adminAccessLog.count({ where: { accountId: legacy.id, reason: "LEGACY_TEST_PLAN_CONVERTED" } })).toBe(1);
  });
});

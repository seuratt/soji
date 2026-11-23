import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { readAppAccounts } from "@/lib/admin/app-accounts";
import { readAdminInvitation } from "@/lib/admin/app-invitations";
import { readSubscriberFile } from "@/lib/admin/subscriber-file";
import { hashPassword, hashToken, verifyPassword } from "@/lib/academy/crypto";
import type { MailMessage, MailResult } from "@/lib/mail/transactional";
import { prisma } from "@/lib/prisma";
import { deleteAccountData, exportAccount } from "./account-data";
import { acceptAppInvitation, checkAppInvitation, issueAppInvitation, resendAppInvitation } from "./invitations";
import { SUPPORT_PILOT_INTAKE_KEY } from "./settings";

type Identity = { id: string; email: string };
let operator: Identity | null;
let delivery: MailResult;
const messages: MailMessage[] = [];
vi.mock("@/auth", () => ({ auth: vi.fn(async () => operator ? { user: operator } : null) }));
vi.mock("@/lib/mail/transactional", () => ({
  sendTransactional: vi.fn(async (message: MailMessage) => {
    messages.push(message);
    return delivery;
  }),
}));

describe.skipIf(process.env.SOJI_APP135_MYSQL_TEST !== "1")("APP-135 invitations in isolated MySQL", () => {
  const prefix = `app135-${randomUUID().slice(0, 8)}`;
  const email = (test: string) => `${prefix}-${test}@example.test`;
  const ld = "Recruit 24-late day";
  let manager: Identity;
  let support: Identity;
  let local = false;
  const ids: string[] = [];
  const invite = (address: string, name = "") => issueAppInvitation({ email: address, name, locale: "pt" });
  const secret = (message = messages.at(-1)) => {
    const value = message?.text.match(/\/app\/invite#([a-f0-9]{64})/)?.[1];
    if (!value) throw new Error("Missing invite token in test email");
    return value;
  };
  const pause = (enabled: boolean) => prisma.appSetting.upsert({
    where: { key: SUPPORT_PILOT_INTAKE_KEY }, create: { key: SUPPORT_PILOT_INTAKE_KEY, value: String(enabled) },
    update: { value: String(enabled) },
  });

  beforeAll(async () => {
    const url = new URL(process.env.DATABASE_URL ?? "");
    if (url.protocol !== "mysql:" || url.hostname !== "127.0.0.1" || url.pathname !== "/soji_app135_integration" ||
        url.searchParams.has("socket") || process.env.APP_DB !== "mysql") throw new Error("Use the isolated APP-135 MySQL database");
    local = true;
    manager = await prisma.user.create({
      data: { email: email("manager"), password: "test", appAdminCapabilities: ["accounts:manage", "pilot:admin"] },
      select: { id: true, email: true },
    });
    support = await prisma.user.create({
      data: { email: email("support"), password: "test", appAdminCapabilities: ["support:operate"] },
      select: { id: true, email: true },
    });
  });

  beforeEach(async () => {
    operator = manager;
    messages.length = 0;
    delivery = { ok: true, provider: "test" };
    await pause(true);
  });

  afterAll(async () => {
    if (!local) return;
    const invites = await prisma.appInvitation.findMany({ where: { email: { startsWith: prefix } }, select: { id: true } });
    await prisma.adminAccessLog.deleteMany({ where: { OR: [
      { adminId: manager?.id ?? "-" }, { accountId: { in: [...ids, ...invites.map(row => row.id), "erased-app-invite"] } },
    ] } });
    await prisma.appInvitation.deleteMany({ where: { email: { startsWith: prefix } } });
    await prisma.academyLearner.deleteMany({ where: { OR: [{ email: { startsWith: prefix } }, { id: { in: ids } }] } });
    await prisma.user.deleteMany({ where: { email: { startsWith: prefix } } });
    await prisma.$disconnect();
  });

  it("normalizes duplicate emails and creates one verified FREE account after concurrent acceptance", async () => {
    const address = email("new");
    const issued = await Promise.all([invite(address, "Rita"), invite(` ${address.toUpperCase()} `, "Rita")]);
    expect(issued.map(result => result.status).sort()).toEqual(["created", "duplicate"]);
    expect(messages).toHaveLength(1);
    expect(messages[0]).toMatchObject({ to: address, tag: "invite_account", locale: "pt", metadataOnly: true });
    expect(messages[0].text).not.toContain("Preferências de e-mail");
    const token = secret();
    const pending = await prisma.appInvitation.findUniqueOrThrow({ where: { email: address } });
    expect(pending).toMatchObject({ delivery: "SENT", tokenHash: hashToken(token), accountId: null });
    expect(await prisma.academyLearner.count({ where: { email: address } })).toBe(0);
    expect(await checkAppInvitation(token)).toBe("setup");
    expect(await acceptAppInvitation(token, "aaaa", true)).toBe("too_short");
    expect(await acceptAppInvitation(token, ld, false)).toBe("consent");
    const growth = await Promise.all([acceptAppInvitation(token, ld, true), acceptAppInvitation(token, ld, true)]);
    expect(growth.sort()).toEqual(["accepted", "invalid"]);
    const account = await prisma.academyLearner.findUniqueOrThrow({ where: { email: address } });
    expect(account).toMatchObject({ src: "app", plan: "FREE", emailVerifiedAt: expect.any(Date), newsletterOptIn: false, trialUsedAt: null });
    expect(verifyPassword(ld, account.passwordHash)).toBe(true);
    expect(await prisma.appInvitation.findUnique({ where: { email: address } })).toMatchObject({
      accountId: account.id, acceptedAt: expect.any(Date), tokenHash: null,
    });
    expect(await prisma.adminAccessLog.count({ where: { accountId: pending.id, reason: "INVITE_ACCEPTED" } })).toBe(1);
    const scope = await readAppAccounts({ scope: "invites", q: address.toUpperCase() });
    expect(scope.inviteRows).toMatchObject([{ email: address, state: "ACCEPTED" }]);
    expect(JSON.stringify(scope)).not.toContain(token);
  });

  it("keeps the Academy identity, purchase, credentials and session while admitting it to the App", async () => {
    const address = email("academy");
    const paidAt = new Date("2026-10-01");
    const passwordHash = hashPassword(ld);
    const learner = await prisma.academyLearner.create({ data: {
      email: address.toUpperCase(), paidAt, stripeSessionId: `test-${prefix}`, amountCents: 1900,
      passwordHash, name: "Nome Academy", newsletterOptIn: true, locale: "es", src: "academy",
    } });
    const session = await prisma.academySession.create({ data: { learnerId: learner.id, tokenHash: hashToken(randomUUID()) } });
    await invite(address, "Nome alternativo");
    const token = secret();
    expect(await checkAppInvitation(token)).toBe("signIn");
    expect(await acceptAppInvitation(token, "Attacker password", true)).toBe("signIn");
    expect(await checkAppInvitation(token, "other")).toBe("differentAccount");
    expect(await checkAppInvitation(token, learner.id)).toBe("confirm");
    expect(await acceptAppInvitation(token, "Unused test password", true, learner.id)).toBe("accepted");
    expect(await prisma.academyLearner.findUnique({ where: { id: learner.id } })).toMatchObject({
      paidAt, amountCents: 1900, emailVerifiedAt: expect.any(Date), passwordHash, name: "Nome Academy",
      newsletterOptIn: true, locale: "es", src: "academy",
    });
    expect(await prisma.academySession.findUnique({ where: { id: session.id } })).toMatchObject({ revokedAt: null });
    expect((await readAppAccounts({ q: address })).rows).toMatchObject([{ id: learner.id, origin: "academy", invitation: "ACCEPTED" }]);
    expect((await readAppAccounts({ scope: "academy", q: address })).rows).toEqual([]);
    expect((await readSubscriberFile(learner.id)).audit.map(row => row.reason)).toContain("INVITE_ACCEPTED");
  });

  it("deduplicates retries, replaces the source token and rejects expired links", async () => {
    const address = email("retry");
    delivery = { ok: false, provider: "test", uncertain: true };
    await invite(address);
    const first = secret();
    const row = await prisma.appInvitation.findUniqueOrThrow({ where: { email: address } });
    expect((await readAdminInvitation(row.id)).state).toBe("UNKNOWN");
    delivery = { ok: true, provider: "test" };
    const retried = await Promise.all([resendAppInvitation(row.id, row.revision), resendAppInvitation(row.id, row.revision)]);
    expect(retried.sort()).toEqual(["changed", "sent"]);
    expect(messages).toHaveLength(2);
    expect(await acceptAppInvitation(first, ld, true)).toBe("invalid");
    const replacement = secret();
    expect(await checkAppInvitation(replacement)).toBe("setup");
    await prisma.appInvitation.update({ where: { id: row.id }, data: { expiresAt: new Date(Date.now() - 1000) } });
    expect(await acceptAppInvitation(replacement, ld, true)).toBe("invalid");
    expect((await readAdminInvitation(row.id)).state).toBe("EXPIRED");
    expect(await prisma.adminAccessLog.count({ where: { accountId: row.id, reason: "INVITE_RESENT" } })).toBe(1);
  });

  it("exposes a failed send only to authorized management and censors tokens and transport diagnostics", async () => {
    delivery = { ok: false, provider: "test", error: "synthetic sensitive transport details" };
    const address = email("failed");
    await invite(address);
    const row = await prisma.appInvitation.findUniqueOrThrow({ where: { email: address } });
    const detail = await readAdminInvitation(row.id);
    expect(detail.state).toBe("FAILED");
    expect(JSON.stringify(detail)).not.toMatch(/tokenHash|transport details/);
    expect(await checkAppInvitation(secret())).toBe("invalid");
    expect(await prisma.adminAccessLog.findFirst({ where: { accountId: row.id, reason: "INVITE_FAILED" } }))
      .toMatchObject({ outcome: "FAILED", capability: "accounts:manage" });
    operator = support;
    await expect(readAdminInvitation(row.id)).rejects.toThrow("404");
    await expect(invite(email("denied"))).rejects.toThrow("404");
    await expect(resendAppInvitation(row.id, row.revision)).rejects.toThrow("404");
  });

  it("honours the selective pause and removes the invitation on account erasure", async () => {
    const address = email("pause");
    await invite(address);
    const token = secret();
    await pause(false);
    expect(await checkAppInvitation(token)).toBe("paused");
    expect(await acceptAppInvitation(token, ld, true)).toBe("paused");
    expect(await invite(email("blocked"))).toEqual({ status: "paused" });
    await pause(true);
    expect(await acceptAppInvitation(token, ld, true)).toBe("accepted");
    const row = await prisma.appInvitation.findUniqueOrThrow({ where: { email: address } });
    if (!row.accountId) throw new Error("Missing account link");
    ids.push(row.accountId);
    expect((await exportAccount(row.accountId)).invitations).toMatchObject([{ acceptedAt: expect.any(Date) }]);
    await deleteAccountData(row.accountId);
    expect(await prisma.appInvitation.count({ where: { email: address } })).toBe(0);
    expect(await prisma.adminAccessLog.count({ where: { accountId: row.id, targetType: "APP_INVITE" } })).toBe(0);
  });
});

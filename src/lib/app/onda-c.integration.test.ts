import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

/**
 * Onda C (2026-12-13) against a local database only (MySQL, or the local Supabase with SOJI_TEST_APP_DB=supabase):
 * activation e-mail once per day and only for the missing step, the opt-out, the abandoned-checkout e-mail (skipped once
 * paid), the follow-up e-mail, and the last-seen throttle. Mail is captured, never sent.
 * Run with: SOJI_APPS_MYSQL_TEST=1 npx vitest run src/lib/app/onda-c.integration.test.ts
 */
const sent: { to: string; subject: string; tag: string }[] = [];
vi.mock("@/lib/mail/transactional", () => ({
  sendTransactional: async (m: { to: string; subject: string; tag: string }) => {
    sent.push({ to: m.to, subject: m.subject, tag: m.tag });
    return { ok: true, provider: "dev" };
  },
}));

import { assertLocalTestBackends, ensureTestAccounts, prisma } from "@/test-support/dual-db";
import { noteAbandonedCheckout, sendOndaCMails } from "./onda-c-mail";
import { touchLastSeen } from "./onda-c-server";
import { getAppSettings } from "./settings";

vi.mock("server-only", () => ({}));

const on = process.env.SOJI_APPS_MYSQL_TEST === "1";
const d = on ? describe : describe.skip;
const ids: string[] = [];
const H = 3_600_000;
const D = 24 * H;
const newAccount = async (createdAt: Date, extra: Record<string, unknown> = {}) => {
  const id = `ondac-${randomUUID().slice(0, 12)}`;
  ids.push(id);
  await ensureTestAccounts(id);
  const data = { email: `${id}@example.test`, name: "Ana", locale: "pt", emailVerifiedAt: createdAt, createdAt, ...extra };
  if (await prisma.academyLearner.findUnique({ where: { id } })) await prisma.academyLearner.update({ where: { id }, data });
  else await prisma.academyLearner.create({ data: { id, ...data } });
  return id;
};
const to = (id: string) => sent.filter((m) => m.to === `${id}@example.test`);

d("Onda C · e-mails and last seen", () => {
  let settings: Awaited<ReturnType<typeof getAppSettings>>;
  beforeAll(async () => {
    assertLocalTestBackends();
    settings = { ...(await getAppSettings()), ondaC: "on" };
  });
  afterAll(async () => {
    await prisma.trialNotice.deleteMany({ where: { accountId: { in: ids } } });
    await prisma.proApplication.deleteMany({ where: { accountId: { in: ids } } });
    await prisma.academyLearner.deleteMany({ where: { id: { in: ids } } });
  });

  it("activation: day 0 asks for the CV once; a second run sends nothing; opt-out gets nothing", async () => {
    const now = new Date();
    const acc = await newAccount(new Date(now.getTime() - 3 * H));
    const off = await newAccount(new Date(now.getTime() - 3 * H), { emailPrefs: { tips: false } });
    await sendOndaCMails(now, 500, settings);
    expect(to(acc).map((m) => m.tag)).toEqual(["onda_c_act"]);
    expect(to(acc)[0].subject).toBe("Junta o teu CV e vê os teus matches");
    await sendOndaCMails(now, 500, settings);
    expect(to(acc)).toHaveLength(1);
    expect(to(off)).toHaveLength(0);
  });

  it("abandoned checkout: sent an hour later, once; skipped when the account paid meanwhile", async () => {
    const now = new Date();
    const acc = await newAccount(new Date(now.getTime() - 20 * D));
    const paid = await newAccount(new Date(now.getTime() - 20 * D));
    await noteAbandonedCheckout(acc, new Date(now.getTime() - 30 * 60_000));
    await sendOndaCMails(now, 500, settings);
    expect(to(acc)).toHaveLength(0);
    await noteAbandonedCheckout(paid, new Date(now.getTime() - 2 * H));
    await prisma.academyLearner.update({ where: { id: paid }, data: { plan: "ACTIVE", currentPeriodEnd: new Date(now.getTime() + 20 * D) } });
    const later = new Date(now.getTime() + 40 * 60_000);
    await sendOndaCMails(later, 500, settings);
    await sendOndaCMails(later, 500, settings);
    expect(to(acc).map((m) => m.tag)).toEqual(["onda_c_ckout"]);
    expect(to(paid)).toHaveLength(0);
  });

  it("follow-up: one e-mail a week for applications 7–14 days old with no answer", async () => {
    const now = new Date();
    const acc = await newAccount(new Date(now.getTime() - 30 * D));
    const appliedAt = new Date(now.getTime() - 9 * D);
    await prisma.proApplication.create({ data: { accountId: acc, title: "Data Annotator", company: "Acme", status: "APPLIED", appliedAt, lastChangeAt: appliedAt, source: "MANUAL" } });
    await sendOndaCMails(now, 500, settings);
    await sendOndaCMails(now, 500, settings);
    expect(to(acc).map((m) => m.tag)).toEqual(["onda_c_fu"]);
  });

  it("last seen: written once, then not again within the hour", async () => {
    const now = new Date();
    const acc = await newAccount(new Date(now.getTime() - D));
    await touchLastSeen(acc, now);
    await touchLastSeen(acc, new Date(now.getTime() + 10 * 60_000));
    expect((await prisma.academyLearner.findUnique({ where: { id: acc } }))?.appLastSeenAt?.getTime()).toBe(now.getTime());
    await touchLastSeen(acc, new Date(now.getTime() + 2 * H));
    expect((await prisma.academyLearner.findUnique({ where: { id: acc } }))?.appLastSeenAt?.getTime()).toBe(now.getTime() + 2 * H);
  });
});

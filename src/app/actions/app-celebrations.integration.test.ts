import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

/**
 * APP-535 · claimCelebration against the local MySQL (never a remote database): allowlist, ownership, server truth
 * (Oferta, goal reached, first application) and one celebration per key.
 * Run with: SOJI_APPS_MYSQL_TEST=1 npx vitest run src/app/actions/app-celebrations.integration.test.ts
 */
const user = vi.hoisted(() => ({ id: "", other: "", readOnly: false }));
vi.mock("next/cache", () => ({ revalidatePath: () => {} }));
vi.mock("@/lib/app/entitlements-server", () => ({
  currentAccess: async () => ({
    account: user.id ? { id: user.id, name: "Ana Teste", timezone: "Europe/Lisbon", financeCurrency: "EUR" } : null,
    ent: { can: () => true, readOnly: user.readOnly },
  }),
}));

import { assertLocalTestBackends, prisma, testAppDb } from "@/test-support/dual-db";
import { claimCelebration } from "./app-celebrations";
import { accountMonth } from "@/lib/app/periods";

const run = process.env.SOJI_APPS_MYSQL_TEST === "1";

describe.skipIf(!run)("APP-535 claimCelebration in local MySQL", () => {
  let id = "";
  let other = "";
  beforeAll(async () => {
    const u = new URL(process.env.DATABASE_URL ?? "");
    if (!["localhost", "127.0.0.1"].includes(u.hostname)) throw Error("Local MySQL only");
    vi.stubEnv("APP_DB", testAppDb());
    assertLocalTestBackends();
    const tag = randomUUID().slice(0, 8);
    id = (await prisma.academyLearner.create({ data: { email: `app535-${tag}@example.test`, name: "Ana Teste", timezone: "Europe/Lisbon" } })).id;
    other = (await prisma.academyLearner.create({ data: { email: `app535o-${tag}@example.test`, name: "Other" } })).id;
    user.id = id;
  });
  afterAll(async () => {
    for (const acc of [id, other]) {
      const apps = await prisma.proApplication.findMany({ where: { accountId: acc }, select: { id: true } });
      await prisma.proApplicationEvent.deleteMany({ where: { applicationId: { in: apps.map((a) => a.id) } } });
      await prisma.proApplication.deleteMany({ where: { accountId: acc } });
      await prisma.finEntry.deleteMany({ where: { accountId: acc } });
      await prisma.finGoal.deleteMany({ where: { accountId: acc } });
      await prisma.subEvent.deleteMany({ where: { accountId: acc } });
      await prisma.academyLearner.deleteMany({ where: { id: acc } });
    }
    vi.unstubAllEnvs();
  });

  it("refuses unknown kinds, bad references and signed-out calls", async () => {
    expect(await claimCelebration("party")).toEqual({ ok: false, error: "invalid" });
    expect(await claimCelebration("offer", "../etc")).toEqual({ ok: false, error: "invalid" });
    expect(await claimCelebration("offer", { id: 1 })).toEqual({ ok: false, error: "invalid" });
    user.id = "";
    expect(await claimCelebration("first-application")).toEqual({ ok: false, error: "signed_out" });
    user.id = id;
  });

  it("refuses read-only accounts", async () => {
    user.readOnly = true;
    expect(await claimCelebration("first-application")).toEqual({ ok: false, error: "forbidden" });
    user.readOnly = false;
  });

  it("first application: only with exactly one recent application, once", async () => {
    expect(await claimCelebration("first-application")).toEqual({ ok: true, celebrate: false });
    await prisma.proApplication.create({ data: { accountId: id, title: "Rater", company: "Mercor", status: "SAVED", source: "MANUAL" } });
    const r = await claimCelebration("first-application");
    expect(r).toMatchObject({ ok: true, celebrate: true, facts: { kind: "first-application" } });
    expect(await claimCelebration("first-application")).toEqual({ ok: true, celebrate: false });
  });

  it("offer: own application in Oferta only, once per application", async () => {
    const mine = await prisma.proApplication.create({ data: { accountId: id, title: "Annotator", company: "Outlier", status: "APPLIED", source: "MANUAL" } });
    const theirs = await prisma.proApplication.create({ data: { accountId: other, title: "X", company: "Y", status: "OFFER", source: "MANUAL" } });
    expect(await claimCelebration("offer", mine.id)).toEqual({ ok: true, celebrate: false }); // not in Oferta
    expect(await claimCelebration("offer", theirs.id)).toEqual({ ok: true, celebrate: false }); // not mine
    await prisma.proApplication.update({ where: { id: mine.id }, data: { status: "OFFER" } });
    expect(await claimCelebration("offer", mine.id)).toMatchObject({ ok: true, celebrate: true, facts: { kind: "offer", company: "Outlier", name: "Ana Teste" } });
    expect(await claimCelebration("offer", mine.id)).toEqual({ ok: true, celebrate: false });
  });

  it("goal: only when the month's goal is reached (account month), once per month", async () => {
    const month = accountMonth("Europe/Lisbon");
    await prisma.finGoal.create({ data: { accountId: id, month, targetCents: 10_000, currency: "EUR" } });
    expect(await claimCelebration("goal")).toEqual({ ok: true, celebrate: false });
    const date = new Date(`${month}-01T12:00:00Z`);
    await prisma.finEntry.create({
      data: { accountId: id, kind: "INCOME", date, platform: "Mercor", amountCents: 12_000, currency: "EUR", baseCurrency: "EUR", fxRate: 1, amountBaseCents: 12_000, status: "PAID" },
    });
    expect(await claimCelebration("goal", "1999-01")).toMatchObject({ ok: true, celebrate: true, facts: { kind: "goal", month } }); // browser ref ignored
    expect(await claimCelebration("goal")).toEqual({ ok: true, celebrate: false });
    const row = await prisma.academyLearner.findUnique({ where: { id }, select: { uiTips: true } });
    const t = typeof row?.uiTips === "string" ? JSON.parse(row.uiTips) : row?.uiTips;
    expect(t.celebrated).toEqual(expect.arrayContaining(["first-application", `goal:${month}`]));
    expect(t.celebrated.some((k: string) => k.startsWith("offer:"))).toBe(true);
  });

  it("parallel claims of a new key: exactly one celebrates (locked write)", async () => {
    const app = await prisma.proApplication.create({ data: { accountId: id, title: "Parallel", company: "Appen", status: "OFFER", source: "MANUAL" } });
    const results = await Promise.all([1, 2, 3].map(() => claimCelebration("offer", app.id)));
    expect(results.filter((r) => r.ok && r.celebrate)).toHaveLength(1);
  });
});

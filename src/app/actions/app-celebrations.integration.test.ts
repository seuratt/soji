import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

/**
 * APP-535 · claimCelebration against the local MySQL (never a remote database): allowlist, ownership, server truth
 * (Oferta, goal reached, first application, weekly game goal, first payment) and one celebration per key.
 * Also runs with App models on the local Supabase Postgres (SOJI_TEST_APP_DB=supabase, see scripts/test-integration.sh).
 * Run with: SOJI_APPS_MYSQL_TEST=1 npx vitest run src/app/actions/app-celebrations.integration.test.ts
 */
const user = vi.hoisted(() => ({ id: "", email: "", other: "", readOnly: false, gameOn: true, gameViews: 0 }));
vi.mock("next/cache", () => ({ revalidatePath: () => {} }));
// gameSwitchOn reads the request path (dev `?game=` override) and the game switch from the settings.
vi.mock("next/headers", () => ({ headers: async () => new Map([["x-app-path", "/pt/app"]]) }));
vi.mock("@/lib/app/settings", async (orig) => {
  const real = await orig<typeof import("@/lib/app/settings")>();
  return { ...real, getAppSettings: async () => ({ ...real.parseAppSettings(() => undefined), uiV2: "on", gamification: user.gameOn ? "on" : "off" }) };
});
// The real game view, counted (the week-goal claim must skip it when the week was already celebrated).
vi.mock("@/lib/app/gamification/service", async (orig) => {
  const real = await orig<typeof import("@/lib/app/gamification/service")>();
  return { ...real, gameView: async (...a: Parameters<typeof real.gameView>) => (user.gameViews++, real.gameView(...a)) };
});
vi.mock("@/lib/app/entitlements-server", () => ({
  currentAccess: async () => ({
    account: user.id ? { id: user.id, email: user.email || null, name: "Ana Teste", timezone: "Europe/Lisbon", financeCurrency: "EUR" } : null,
    ent: { can: () => true, readOnly: user.readOnly },
  }),
}));

import { assertLocalTestBackends, prisma, testAppDb } from "@/test-support/dual-db";
import { claimCelebration } from "./app-celebrations";
import { accountMonth } from "@/lib/app/periods";
import { addDays, dayIn, weekOf } from "@/lib/app/gamification/engine";

const DAY_MS = 86_400_000;

const run = process.env.SOJI_APPS_MYSQL_TEST === "1";

describe.skipIf(!run)("APP-535 claimCelebration in local MySQL", () => {
  let id = "";
  let other = "";
  const extra: string[] = [];
  /** A fresh account for one scenario; becomes the signed-in user. */
  const signIn = async (tag: string) => {
    const email = `app535${tag}-${randomUUID().slice(0, 8)}@example.test`;
    const acc = await prisma.academyLearner.create({ data: { email, name: "Ana Teste", timezone: "Europe/Lisbon" } });
    extra.push(acc.id);
    user.id = acc.id;
    user.email = email;
    return acc.id;
  };
  const celebrated = async (acc: string): Promise<string[]> => {
    const row = await prisma.academyLearner.findUnique({ where: { id: acc }, select: { uiTips: true } });
    const t = typeof row?.uiTips === "string" ? JSON.parse(row.uiTips) : row?.uiTips;
    return t?.celebrated ?? [];
  };
  /** The weekly game goal (1 action) met on `day` (account zone). */
  const meetWeek = async (acc: string, day: string) => {
    await prisma.proGameState.upsert({ where: { accountId: acc }, update: { weeklyGoal: 1 }, create: { accountId: acc, weeklyGoal: 1, startedDay: addDays(day, -30) } });
    await prisma.proGameDaily.create({ data: { accountId: acc, day, quality: 1, qualityXp: 10 } });
  };
  const paid = (acc: string, p: { status?: string; ageDays?: number } = {}) => {
    const at = new Date(Date.now() - (p.ageDays ?? 0) * DAY_MS);
    return prisma.finEntry.create({
      data: { accountId: acc, kind: "INCOME", date: new Date(`${at.toISOString().slice(0, 10)}T00:00:00Z`), createdAt: at, platform: "Mercor", amountCents: 5_000, currency: "EUR", baseCurrency: "EUR", fxRate: 1, amountBaseCents: 5_000, status: p.status ?? "PAID" },
    });
  };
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
    vi.useRealTimers();
    for (const acc of [id, other, ...extra]) {
      const apps = await prisma.proApplication.findMany({ where: { accountId: acc }, select: { id: true } });
      await prisma.proApplicationEvent.deleteMany({ where: { applicationId: { in: apps.map((a) => a.id) } } });
      await prisma.proApplication.deleteMany({ where: { accountId: acc } });
      await prisma.finEntry.deleteMany({ where: { accountId: acc } });
      await prisma.finGoal.deleteMany({ where: { accountId: acc } });
      await prisma.subEvent.deleteMany({ where: { accountId: acc } });
      await prisma.proGameDaily.deleteMany({ where: { accountId: acc } });
      await prisma.proGameState.deleteMany({ where: { accountId: acc } });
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

  describe("week-goal (motion M15)", () => {
    const today = () => dayIn("Europe/Lisbon", new Date());

    it("week not met: nothing, nothing stored", async () => {
      const acc = await signIn("wk0");
      expect(await claimCelebration("week-goal")).toEqual({ ok: true, celebrate: false });
      await prisma.proGameState.create({ data: { accountId: acc, weeklyGoal: 3, startedDay: addDays(today(), -30) } });
      await prisma.proGameDaily.create({ data: { accountId: acc, day: today(), quality: 1, qualityXp: 10 } }); // 1 of 3
      expect(await claimCelebration("week-goal")).toEqual({ ok: true, celebrate: false });
      expect(await celebrated(acc)).toEqual([]);
    });

    it("met: celebrates once per week (browser ref ignored); the second claim skips the game view", async () => {
      const acc = await signIn("wk1");
      await meetWeek(acc, today());
      expect(await claimCelebration("week-goal", "1999-01-04")).toMatchObject({ ok: true, celebrate: true, facts: { kind: "week-goal" } });
      expect(await celebrated(acc)).toEqual([`week:${weekOf(today())}`]);
      const views = user.gameViews;
      expect(await claimCelebration("week-goal")).toEqual({ ok: true, celebrate: false });
      expect(user.gameViews).toBe(views); // cheap check first: already celebrated this week
    });

    it("a new week is a new key", async () => {
      const acc = await signIn("wk2");
      await meetWeek(acc, today());
      expect(await claimCelebration("week-goal")).toMatchObject({ celebrate: true });
      vi.useFakeTimers({ toFake: ["Date"] });
      vi.setSystemTime(Date.now() + 7 * DAY_MS);
      try {
        const next = today();
        expect(await claimCelebration("week-goal")).toEqual({ ok: true, celebrate: false }); // new week, not met yet
        await prisma.proGameDaily.create({ data: { accountId: acc, day: next, quality: 1, qualityXp: 10 } });
        expect(await claimCelebration("week-goal")).toMatchObject({ celebrate: true });
        expect(await celebrated(acc)).toEqual([`week:${addDays(weekOf(next), -7)}`, `week:${weekOf(next)}`]);
      } finally {
        vi.useRealTimers();
      }
    });

    it("parallel claims of the same week: exactly one celebrates", async () => {
      const acc = await signIn("wk3");
      await meetWeek(acc, today());
      const results = await Promise.all([1, 2, 3].map(() => claimCelebration("week-goal")));
      expect(results.filter((r) => r.ok && r.celebrate)).toHaveLength(1);
      expect(await celebrated(acc)).toEqual([`week:${weekOf(today())}`]);
    });

    it("game switch off or game hidden (gameView null): nothing", async () => {
      const acc = await signIn("wk4");
      await meetWeek(acc, today());
      user.gameOn = false;
      try {
        expect(await claimCelebration("week-goal")).toEqual({ ok: true, celebrate: false });
      } finally {
        user.gameOn = true;
      }
      await prisma.proGameState.update({ where: { accountId: acc }, data: { hidden: true } });
      expect(await claimCelebration("week-goal")).toEqual({ ok: true, celebrate: false });
      expect(await celebrated(acc)).toEqual([]);
    });

    it("read-only accounts: forbidden", async () => {
      const acc = await signIn("wk5");
      await meetWeek(acc, today());
      user.readOnly = true;
      try {
        expect(await claimCelebration("week-goal")).toEqual({ ok: false, error: "forbidden" });
      } finally {
        user.readOnly = false;
      }
      expect(await celebrated(acc)).toEqual([]);
    });
  });

  describe("first-payment (motion M15)", () => {
    it("only with exactly one paid earning registered just now, once per account", async () => {
      const acc = await signIn("pay1");
      expect(await claimCelebration("first-payment")).toEqual({ ok: true, celebrate: false }); // nothing yet
      const pending = await paid(acc, { status: "PENDING" });
      expect(await claimCelebration("first-payment")).toEqual({ ok: true, celebrate: false }); // pending is not paid
      await prisma.finEntry.update({ where: { id: pending.id }, data: { status: "PAID" } }); // marked as paid today
      expect(await claimCelebration("first-payment", "ignored")).toMatchObject({ ok: true, celebrate: true, facts: { kind: "first-payment" } });
      expect(await claimCelebration("first-payment")).toEqual({ ok: true, celebrate: false });
      // Even after removing it and registering a new single payment, it never plays again.
      await prisma.finEntry.deleteMany({ where: { accountId: acc } });
      await paid(acc);
      expect(await claimCelebration("first-payment")).toEqual({ ok: true, celebrate: false });
      expect(await celebrated(acc)).toEqual(["first-payment"]);
    });

    it("an old single payment or a second payment is not a first payment", async () => {
      const old = await signIn("pay2");
      await paid(old, { ageDays: 40 });
      expect(await claimCelebration("first-payment")).toEqual({ ok: true, celebrate: false });
      const two = await signIn("pay3");
      await paid(two, { ageDays: 40 });
      await paid(two);
      expect(await claimCelebration("first-payment")).toEqual({ ok: true, celebrate: false });
      expect(await celebrated(old)).toEqual([]);
      expect(await celebrated(two)).toEqual([]);
    });

    it("parallel claims: exactly one celebrates; read-only accounts are refused", async () => {
      const acc = await signIn("pay4");
      await paid(acc);
      user.readOnly = true;
      try {
        expect(await claimCelebration("first-payment")).toEqual({ ok: false, error: "forbidden" });
      } finally {
        user.readOnly = false;
      }
      const results = await Promise.all([1, 2, 3].map(() => claimCelebration("first-payment")));
      expect(results.filter((r) => r.ok && r.celebrate)).toHaveLength(1);
    });
  });
});

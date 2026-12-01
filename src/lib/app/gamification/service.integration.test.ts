import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

/**
 * APP-554 fix 1 · gamification against the local MySQL (never a remote database), through the real flows:
 * B1 (old account: the Hoje page read + the browser's claim never celebrate old news), I1 (stage signals, 3 rejections
 * a day), I2 (CV quality fixed at confirmation), I3 (follow-up rules), I4 (reward only for a paid Stripe subscription),
 * M7 (undo of "Sim"), undo removes XP, page views never write, switch off = nothing.
 * Run with: SOJI_APPS_MYSQL_TEST=1 npx vitest run src/lib/app/gamification/service.integration.test.ts
 */
const sw = vi.hoisted(() => ({ on: true, account: null as null | Record<string, unknown> }));
vi.mock("next/cache", () => ({ revalidatePath: () => {} }));
vi.mock("next/headers", () => ({ headers: async () => new Map([["x-app-path", "/pt/app"]]) }));
vi.mock("@/lib/app/settings", async (orig) => {
  const real = await orig<typeof import("@/lib/app/settings")>();
  return { ...real, getAppSettings: async () => ({ ...real.parseAppSettings(() => undefined), uiV2: "on", gamification: sw.on ? "on" : "off", gamificationChestReward: true }) };
});
vi.mock("@/lib/app/entitlements-server", () => ({
  currentAccess: async () => ({ account: sw.account, ent: { readOnly: false, granted: false, paid: true, can: () => true } }),
}));

import { prisma } from "@/lib/prisma";
import { followupEligible, fullWeekRewardEligible, gameConfirmApply, gameOnMove, gameRecord, gameRevokeBySrc, gameView, grantChestReward } from "./service";
import { claimGameMilestone } from "@/app/actions/app-gamification";
import { dayIn } from "./engine";

const run = process.env.SOJI_APPS_MYSQL_TEST === "1";
const DAY = 86_400_000;

describe.skipIf(!run)("APP-554 gamification (fix 1) in local MySQL", () => {
  const ids: string[] = [];
  const mk = async (tag: string) => {
    const a = await prisma.academyLearner.create({ data: { email: `app554-${tag}-${randomUUID().slice(0, 6)}@example.test`, name: "Ana", timezone: "Europe/Lisbon" } });
    ids.push(a.id);
    return { id: a.id, email: a.email, timezone: a.timezone, plan: "FREE", stripeSubId: null as string | null };
  };
  const app = async (accountId: string, p: { jobSlug?: string | null; listing?: boolean; ageDays?: number; cvVersionId?: string | null; cvChoice?: string | null; status?: string } = {}) =>
    prisma.proApplication.create({
      data: { accountId, title: "Rater", status: p.status ?? "SAVED", source: "MANUAL", jobSlug: p.jobSlug ?? null, listingOpenedAt: p.listing ? new Date() : null, createdAt: new Date(Date.now() - (p.ageDays ?? 0) * DAY), cvVersionId: p.cvVersionId ?? null, cvChoice: p.cvChoice ?? null },
    });
  const ev = (applicationId: string, from: string | null, to: string, at = new Date()) => prisma.proApplicationEvent.create({ data: { applicationId, from, to, at } });
  const xp = async (accountId: string) => (await prisma.proGameDaily.findMany({ where: { accountId } })).reduce((s, r) => s + r.qualityXp + Math.min(20, r.lowXp) + r.bonusXp, 0);
  const goal = async (accountId: string) => (await prisma.proGameDaily.findMany({ where: { accountId } })).reduce((s, r) => s + r.quality, 0);

  beforeAll(() => {
    const u = new URL(process.env.DATABASE_URL ?? "");
    if (!["localhost", "127.0.0.1"].includes(u.hostname)) throw Error("Local MySQL only");
    vi.stubEnv("APP_DB", "mysql");
  });
  afterAll(async () => {
    for (const id of ids) {
      const apps = await prisma.proApplication.findMany({ where: { accountId: id }, select: { id: true } });
      await prisma.proApplicationEvent.deleteMany({ where: { applicationId: { in: apps.map((a) => a.id) } } });
      await prisma.proApplication.deleteMany({ where: { accountId: id } });
      await prisma.cvVersion.deleteMany({ where: { accountId: id } });
      for (const t of ["proGameEvent", "proGameDaily", "proGameState", "proCredit"] as const) await (prisma[t] as { deleteMany: (a: object) => Promise<unknown> }).deleteMany({ where: { accountId: id } });
      await prisma.academyLearner.deleteMany({ where: { id } });
    }
    vi.unstubAllEnvs();
  });

  it("B1: an old account with an offer from 60 days ago is never celebrated (Hoje read + claim, then a first action)", async () => {
    const a = await mk("b1");
    sw.account = a;
    const old = new Date(Date.now() - 60 * DAY);
    const x = await app(a.id, { jobSlug: "job-old", ageDays: 70 });
    for (const [f, t] of [[null, "SAVED"], ["SAVED", "APPLIED"], ["APPLIED", "INTERVIEW"], ["INTERVIEW", "OFFER"]] as const) await ev(x.id, f, t, old);
    // The Hoje page (and the top bar) read: no writes at all.
    const view = await gameView(a.id, a.email, a.timezone, "/pt/app");
    expect(view?.pending).toBe(0);
    expect(await prisma.proGameState.count({ where: { accountId: a.id } })).toBe(0);
    // The browser's claim after paint.
    expect(await claimGameMilestone()).toBeNull();
    // First action (a job seen): the baseline is written with the state, silently.
    await gameRecord({ kind: "view", ref: `${dayIn("Europe/Lisbon", new Date())}:job-x`, xp: 2, quality: 0 }, { account: a });
    const st = await prisma.proGameState.findUniqueOrThrow({ where: { accountId: a.id } });
    expect(Object.keys(st.milestones as object).sort()).toEqual(["first-application", "first-interview", "first-offer"]);
    expect(st.celebrate).toEqual([]);
    expect(await claimGameMilestone()).toBeNull();
  });

  it("I1: fake applications give no stage XP; real ones give it once (highest stage); max 3 rejections a day", async () => {
    const a = await mk("i1");
    const fake = await app(a.id, { ageDays: 0 });
    const e1 = await ev(fake.id, "SAVED", "REJECTED");
    await gameOnMove({ account: a }, fake, "SAVED", "REJECTED", e1.id);
    expect(await goal(a.id)).toBe(0);
    expect(await prisma.proGameEvent.count({ where: { accountId: a.id, kind: "rejection" } })).toBe(0);
    // Real: job link, created 3 days ago. Interview then offer = 50 XP, 1 for the goal.
    const real = await app(a.id, { jobSlug: "job-1", ageDays: 3 });
    const i = await ev(real.id, "APPLIED", "INTERVIEW");
    await gameOnMove({ account: a }, real, "APPLIED", "INTERVIEW", i.id);
    const o = await ev(real.id, "INTERVIEW", "OFFER");
    await gameOnMove({ account: a }, real, "INTERVIEW", "OFFER", o.id);
    const ledger = await prisma.proGameEvent.findMany({ where: { accountId: a.id, kind: { in: ["interview", "offer"] } } });
    expect(ledger.reduce((s, e) => s + e.xp, 0)).toBe(50);
    expect(await goal(a.id)).toBe(1);
    // 4 real rejections the same day: only 3 count.
    for (let k = 0; k < 4; k++) {
      const r = await app(a.id, { jobSlug: `job-r${k}`, ageDays: 2 });
      const e = await ev(r.id, "APPLIED", "REJECTED");
      await gameOnMove({ account: a }, r, "APPLIED", "REJECTED", e.id);
    }
    expect(await prisma.proGameEvent.count({ where: { accountId: a.id, kind: "rejection" } })).toBe(3);
    expect(await goal(a.id)).toBe(4);
  });

  it("I2: CV quality is fixed at confirmation; linking a CV later adds nothing; 'file' needs a file; deleting the CV keeps XP", async () => {
    const a = await mk("i2");
    const bulk = await app(a.id);
    const e = await ev(bulk.id, "SAVED", "APPLIED");
    await gameOnMove({ account: a }, bulk, "SAVED", "APPLIED", e.id);
    expect(await xp(a.id)).toBe(0);
    const v = await prisma.cvVersion.create({ data: { accountId: a.id, label: "CV", source: "BASE", locale: "pt", doc: {} } });
    await prisma.proApplication.update({ where: { id: bulk.id }, data: { cvVersionId: v.id } });
    const again = await ev(bulk.id, "APPLIED", "APPLIED");
    await gameOnMove({ account: a }, { ...bulk, cvVersionId: v.id }, "APPLIED", "APPLIED", again.id);
    expect(await prisma.proGameEvent.count({ where: { accountId: a.id, kind: "apply" } })).toBe(1);
    expect((await prisma.proGameEvent.findFirstOrThrow({ where: { accountId: a.id, kind: "apply" } })).xp).toBe(0);
    const noFile = await app(a.id, { cvChoice: "file" });
    const e2 = await ev(noFile.id, "SAVED", "APPLIED");
    await gameOnMove({ account: a }, noFile, "SAVED", "APPLIED", e2.id);
    expect((await prisma.proGameEvent.findUniqueOrThrow({ where: { accountId_kind_ref: { accountId: a.id, kind: "apply", ref: noFile.id } } })).xp).toBe(0);
    const withCv = await app(a.id, { cvVersionId: v.id });
    const e3 = await ev(withCv.id, "SAVED", "APPLIED");
    await gameOnMove({ account: a }, withCv, "SAVED", "APPLIED", e3.id);
    const before = await xp(a.id);
    expect(before).toBeGreaterThanOrEqual(30);
    await prisma.cvVersion.delete({ where: { id: v.id } });
    expect(await xp(a.id)).toBe(before);
  });

  it("M7 and undo: 'Sim' upgrades the move's row; undoing the move removes it; a later board move is not confirmed", async () => {
    const a = await mk("m7");
    const x = await app(a.id, { jobSlug: "job-m7", listing: true });
    const e = await ev(x.id, "SAVED", "APPLIED");
    await gameOnMove({ account: a }, x, "SAVED", "APPLIED", e.id);
    await gameConfirmApply({ account: a }, x.id, e.id);
    expect(await xp(a.id)).toBe(20 + 0);
    expect(await goal(a.id)).toBe(1);
    await gameRevokeBySrc(a.id, e.id);
    expect(await goal(a.id)).toBe(0);
    expect(await xp(a.id)).toBe(0);
    const later = await ev(x.id, "SAVED", "APPLIED");
    await gameOnMove({ account: a }, x, "SAVED", "APPLIED", later.id);
    expect(await goal(a.id)).toBe(0);
  });

  it("I3: follow-up only 5+ days after applying, on Candidatada / Sem resposta, once per 7 days", async () => {
    const a = await mk("i3");
    const fresh = await app(a.id, { status: "APPLIED" });
    await prisma.proApplication.update({ where: { id: fresh.id }, data: { appliedAt: new Date() } });
    expect(await followupEligible(a, { id: fresh.id, status: "APPLIED", appliedAt: new Date() })).toBe(false);
    const due = { id: fresh.id, status: "APPLIED", appliedAt: new Date(Date.now() - 6 * DAY) };
    expect(await followupEligible(a, due)).toBe(true);
    expect(await followupEligible(a, { ...due, status: "REJECTED" })).toBe(false);
    await gameRecord({ kind: "followup", ref: `${fresh.id}:${dayIn("Europe/Lisbon", new Date())}`, xp: 25, quality: 1 }, { account: a });
    expect(await followupEligible(a, due)).toBe(false);
  });

  it("I4: the full-week reward is only for an active, paid Stripe subscription; once a week", async () => {
    expect(fullWeekRewardEligible({ plan: "TRIAL", stripeSubId: null }, false)).toBe(false);
    expect(fullWeekRewardEligible({ plan: "FREE", stripeSubId: null }, true)).toBe(false);
    expect(fullWeekRewardEligible({ plan: "ACTIVE", stripeSubId: "sub_1" }, true)).toBe(false);
    expect(fullWeekRewardEligible({ plan: "ACTIVE", stripeSubId: "sub_1" }, false)).toBe(true);
    const a = await mk("i4");
    await gameRecord({ kind: "view", ref: "x", xp: 2, quality: 0 }, { account: a });
    expect(await grantChestReward(a.id, "2026-11-30", "2026-12-01", { stripePaid: false })).toBe(false);
    const [p, q] = await Promise.all([grantChestReward(a.id, "2026-11-30", "2026-12-01", { stripePaid: true }), grantChestReward(a.id, "2026-11-30", "2026-12-01", { stripePaid: true })]);
    expect([p, q].filter(Boolean)).toHaveLength(1);
    expect(await prisma.proCredit.count({ where: { accountId: a.id, kind: "JOB_PREP" } })).toBe(1);
  });

  it("switch off: nothing is read or written", async () => {
    const a = await mk("off");
    sw.on = false;
    expect(await gameRecord({ kind: "view", ref: "y", xp: 2, quality: 0 }, { account: a })).toBe(false);
    expect(await gameView(a.id, a.email, a.timezone, "/pt/app/x")).toBeNull();
    expect(await prisma.proGameState.count({ where: { accountId: a.id } })).toBe(0);
    sw.on = true;
  });
});

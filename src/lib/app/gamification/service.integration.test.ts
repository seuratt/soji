import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { quotaWeek } from "@/lib/app/cv-ai/core";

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

import { assertLocalTestBackends, prisma, testAppDb } from "@/test-support/dual-db";
import { followupEligible, followupQuality, fullWeekRewardEligible, gameConfirmApply, gameOnMove, gameRecord, gameRestoreRows, gameRevoke, gameRevokeApp, gameRevokeBySrc, gameSetGoal, gameView, grantChestReward } from "./service";
import { ackGameMilestone, claimGameMilestone } from "@/app/actions/app-gamification";
import { extraPrepCredits } from "@/lib/app/job-prep/service";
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
    vi.stubEnv("APP_DB", testAppDb());
    assertLocalTestBackends();
  });
  afterAll(async () => {
    for (const id of ids) {
      const apps = await prisma.proApplication.findMany({ where: { accountId: id }, select: { id: true } });
      await prisma.proApplicationEvent.deleteMany({ where: { applicationId: { in: apps.map((a) => a.id) } } });
      await prisma.proApplication.deleteMany({ where: { accountId: id } });
      await prisma.cvVersion.deleteMany({ where: { accountId: id } });
      await prisma.proProfile.deleteMany({ where: { accountId: id } });
      await prisma.jobPrep.deleteMany({ where: { accountId: id } });
      await prisma.appNotification.deleteMany({ where: { accountId: id } });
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

  const applyQ = async (a: { id: string; email: string; timezone: string; plan: string; stripeSubId: string | null }, x: { id: string; createdAt: Date; listingOpenedAt: Date | null; jobSlug: string | null; cvVersionId: string | null; cvChoice: string | null }) => {
    const e = await ev(x.id, "SAVED", "APPLIED");
    await gameOnMove({ account: a }, x, "SAVED", "APPLIED", e.id);
    await gameConfirmApply({ account: a }, x.id, e.id);
  };

  it("R2-I1: no stage XP without a confirmed application; highest stage once; max 3 stage events a day (atomic)", async () => {
    const a = await mk("i1");
    await gameSetGoal(a, 30);
    // Saved real job, 2 days old, moved straight to Entrevista: nothing.
    const saved = await app(a.id, { jobSlug: "job-s", ageDays: 2 });
    const s1 = await ev(saved.id, "SAVED", "INTERVIEW");
    await gameOnMove({ account: a }, saved, "SAVED", "INTERVIEW", s1.id);
    expect(await prisma.proGameEvent.count({ where: { accountId: a.id, kind: "interview" } })).toBe(0);
    // Confirmed application: interview then offer = 50 XP in all, 1 for the goal (plus 1 for the application).
    const real = await app(a.id, { jobSlug: "job-1", ageDays: 3 });
    await applyQ(a, real);
    const i = await ev(real.id, "APPLIED", "INTERVIEW");
    await gameOnMove({ account: a }, real, "APPLIED", "INTERVIEW", i.id);
    const o = await ev(real.id, "INTERVIEW", "OFFER");
    await gameOnMove({ account: a }, real, "INTERVIEW", "OFFER", o.id);
    const ledger = await prisma.proGameEvent.findMany({ where: { accountId: a.id, kind: { in: ["interview", "offer"] } } });
    expect(ledger.reduce((s, e) => s + e.xp, 0)).toBe(50);
    expect(await goal(a.id)).toBe(2);
    // 4 confirmed applications rejected in parallel: the daily cap (3 stage events in all, 2 already used) lets 1 in.
    const apps = [];
    for (let k = 0; k < 4; k++) {
      const r = await app(a.id, { jobSlug: `job-r${k}`, ageDays: 2 });
      await applyQ(a, r);
      apps.push(r);
    }
    await Promise.all(apps.map(async (r) => {
      const e = await ev(r.id, "APPLIED", "REJECTED");
      await gameOnMove({ account: a }, r, "APPLIED", "REJECTED", e.id);
    }));
    expect(await prisma.proGameEvent.count({ where: { accountId: a.id, kind: { in: ["interview", "offer", "rejection"] } } })).toBe(3);
  });

  it("R2-I2: deleting an application reverses its XP, goal count and missions; undo puts them back", async () => {
    const a = await mk("i2del");
    const v = await prisma.cvVersion.create({ data: { accountId: a.id, label: "CV", source: "BASE", locale: "pt", doc: {} } });
    const x = await app(a.id, { cvVersionId: v.id });
    const c = await ev(x.id, null, "SAVED");
    await gameOnMove({ account: a }, x, null, "SAVED", c.id);
    const e = await ev(x.id, "SAVED", "APPLIED");
    await gameOnMove({ account: a }, x, "SAVED", "APPLIED", e.id);
    expect(await goal(a.id)).toBe(1);
    const day = await prisma.proGameDaily.findFirstOrThrow({ where: { accountId: a.id } });
    expect(day.applyCv).toBe(1);
    const rows = await gameRevokeApp(a.id, x.id, [c.id, e.id]);
    expect(await goal(a.id)).toBe(0);
    expect(await xp(a.id)).toBe(0);
    expect((await prisma.proGameDaily.findFirstOrThrow({ where: { accountId: a.id } })).applyCv).toBe(0);
    await gameRestoreRows(a.id, rows);
    expect(await goal(a.id)).toBe(1);
    await gameRestoreRows(a.id, rows);
    expect(await goal(a.id)).toBe(1);
  });

  it("R3-I1: deleting an old application keeps that day's activity: the streak and freezes do not change", async () => {
    const a = await mk("r3i1");
    sw.account = a;
    const today = dayIn("Europe/Lisbon", new Date());
    const add = (n: number) => new Date(Date.now() + n * DAY).toISOString().slice(0, 10);
    // 6 active days; 3 days ago the only gesture was saving X (its ledger row).
    await prisma.proGameState.create({ data: { accountId: a.id, startedDay: add(-6), weeklyGoal: 30, milestones: {}, celebrate: [] } });
    const x = await app(a.id);
    for (let i = 6; i >= 1; i--) {
      const d = add(-i);
      await prisma.proGameDaily.create({ data: { accountId: a.id, day: d, ...(i === 3 ? { saves: 1, lowXp: 5 } : { views: 3, lowXp: 6 }) } });
    }
    await prisma.proGameEvent.create({ data: { accountId: a.id, kind: "save", ref: x.id, day: add(-3), xp: 5, tier: "low" } });
    const before = await gameView(a.id, a.email, a.timezone, "/pt/app/r3a");
    expect(before?.streak.days).toBe(6);
    await gameRevokeApp(a.id, x.id, []);
    const after = await gameView(a.id, a.email, a.timezone, "/pt/app/r3b");
    expect(after?.streak.days).toBe(6);
    expect(after?.streak.freezes).toBe(before?.streak.freezes);
    expect(after!.xp.total).toBe(before!.xp.total - 5);
    void today;
  });

  // Credits (Pedro 2026-12-13): Pro has 40 credits a month, a full preparation costs 3, a reward unit is worth 3 credits.
  it("R3-M4: a failed plan preparation frees its credits for the one paid with extra credits (they come back)", async () => {
    const a = await mk("r3m4");
    const week = new Date(`${quotaWeek(new Date())}T00:00:00Z`);
    await prisma.proCredit.create({ data: { accountId: a.id, kind: "JOB_PREP", qty: 1, ref: "game:credits" } });
    const preps = [];
    // 14 full preparations = 42 credits: 40 from the month, 2 from the reward's 3.
    for (let k = 0; k < 14; k++) preps.push(await prisma.jobPrep.create({ data: { accountId: a.id, jobRef: `j${k}`, jobTitle: "R", company: "X", versionId: "v", status: "READY", weekOf: week } }));
    await prisma.proCredit.create({ data: { accountId: a.id, kind: "AI_CREDIT", qty: -2, ref: preps[13]!.id } });
    expect(await extraPrepCredits(a.id)).toBe(1);
    await prisma.jobPrep.update({ where: { id: preps[2]!.id }, data: { status: "FAILED" } });
    expect(await extraPrepCredits(a.id)).toBe(3);
  });

  it("R2-I3: imported history gives no XP for follow-ups and no stage XP", async () => {
    const a = await mk("i3imp");
    const imp = await prisma.proApplication.create({ data: { accountId: a.id, title: "Old", status: "NO_REPLY", source: "MANUAL", appliedAt: new Date(Date.now() - 60 * DAY), createdAt: new Date(Date.now() - 2 * DAY) } });
    expect(await followupQuality(a.id, imp.id)).toBe(false);
    const e = await ev(imp.id, "NO_REPLY", "INTERVIEW");
    await gameOnMove({ account: a }, imp, "NO_REPLY", "INTERVIEW", e.id);
    expect(await xp(a.id)).toBe(2); // only the status move (low XP)
    expect(await goal(a.id)).toBe(0);
  });

  it("R2-I4: the weekly goal is met by every source through one path (goal record written)", async () => {
    const met = async (accountId: string) => prisma.proGameEvent.count({ where: { accountId, kind: "goal_met" } });
    // Board move with a CV.
    const a1 = await mk("g1");
    await gameSetGoal(a1, 1);
    const v = await prisma.cvVersion.create({ data: { accountId: a1.id, label: "CV", source: "BASE", locale: "pt", doc: {} } });
    const x1 = await app(a1.id, { cvVersionId: v.id });
    const e1 = await ev(x1.id, "SAVED", "APPLIED");
    await gameOnMove({ account: a1 }, x1, "SAVED", "APPLIED", e1.id);
    expect(await met(a1.id)).toBe(1);
    // "Sim, candidatei-me".
    const a2 = await mk("g2");
    await gameSetGoal(a2, 1);
    await applyQ(a2, await app(a2.id, { jobSlug: "job-g2", listing: true }));
    expect(await met(a2.id)).toBe(1);
    // Follow-up on a confirmed application.
    const a3 = await mk("g3");
    await gameSetGoal(a3, 2);
    await applyQ(a3, await app(a3.id, { jobSlug: "job-g3" }));
    expect(await met(a3.id)).toBe(0);
    await gameRecord({ kind: "followup", ref: "x:today", xp: 25, quality: 1 }, { account: a3 });
    expect(await met(a3.id)).toBe(1);
    // Wizard suggestion when no goal was chosen (2 for "extra"): one action does not meet it.
    const a4 = await mk("g4");
    await prisma.proProfile.create({ data: { accountId: a4.id, goalMain: "extra" } });
    await applyQ(a4, await app(a4.id, { jobSlug: "job-g4" }));
    expect(await met(a4.id)).toBe(0);
    await prisma.proProfile.deleteMany({ where: { accountId: a4.id } });
  });

  it("R2-M4 and R2-M6: a milestone stays queued until acknowledged; undoing a follow-up moves lastActiveDay back", async () => {
    const a = await mk("m4");
    sw.account = a;
    await gameRecord({ kind: "status", ref: "s1", xp: 2, quality: 0, milestones: ["first-interview"] }, { account: a });
    expect(await claimGameMilestone()).toBe("first-interview");
    expect(await claimGameMilestone()).toBe("first-interview");
    expect(await ackGameMilestone("first-interview")).toEqual({ ok: true });
    expect(await claimGameMilestone()).toBeNull();
    const b = await mk("m6");
    await gameRecord({ kind: "followup", ref: "f:1", xp: 0, quality: 0 }, { account: b });
    expect((await prisma.proGameState.findUniqueOrThrow({ where: { accountId: b.id } })).lastActiveDay).toBe(dayIn("Europe/Lisbon", new Date()));
    await gameRevoke(b.id, "followup", "f:1");
    expect((await prisma.proGameState.findUniqueOrThrow({ where: { accountId: b.id } })).lastActiveDay).toBeNull();
  });

  it("R2-I6: a failed preparation gives the extra credits back", async () => {
    const a = await mk("i6");
    const week = new Date(`${quotaWeek(new Date())}T00:00:00Z`);
    await prisma.proCredit.create({ data: { accountId: a.id, kind: "JOB_PREP", qty: 1, ref: "game:credits" } });
    // 13 full preparations = 39 credits of the month's 40; the next one (3) takes 1 from the month and 2 extra.
    for (let k = 0; k < 13; k++) await prisma.jobPrep.create({ data: { accountId: a.id, jobRef: `q${k}`, jobTitle: "Rater", company: "X", versionId: "v", status: "READY", weekOf: week } });
    const prep = await prisma.jobPrep.create({ data: { accountId: a.id, jobRef: "job", jobTitle: "Rater", company: "X", versionId: "v", status: "QUEUED", weekOf: week } });
    await prisma.proCredit.create({ data: { accountId: a.id, kind: "AI_CREDIT", qty: -2, ref: prep.id } });
    expect(await extraPrepCredits(a.id)).toBe(1);
    await prisma.jobPrep.update({ where: { id: prep.id }, data: { status: "FAILED" } });
    expect(await extraPrepCredits(a.id)).toBe(3);
    await prisma.jobPrep.deleteMany({ where: { accountId: a.id } });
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

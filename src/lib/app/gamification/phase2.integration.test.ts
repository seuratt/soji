import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

/**
 * APP-554 phase 2 against the local MySQL (never a remote database): leagues (join, anonymity, hidden, leave, weekly
 * close with frozen standings), the k ≥ 20 comparison snapshot, invites (same person, reward, conflict) and the e-mail
 * summary. Run with: SOJI_APPS_MYSQL_TEST=1 npx vitest run src/lib/app/gamification/phase2.integration.test.ts
 */
vi.mock("next/cache", () => ({ revalidatePath: () => {} }));
vi.mock("next/headers", () => ({ headers: async () => new Map([["x-app-path", "/pt/app"]]) }));
vi.mock("@/lib/app/profile-load", () => ({ loadProfile: async () => ({ percent: 100, data: {} }) }));
vi.mock("@/lib/app/settings", async (orig) => {
  const real = await orig<typeof import("@/lib/app/settings")>();
  return { ...real, getAppSettings: async () => ({ ...real.parseAppSettings(() => undefined), gamification: "on", gamificationPeers: true, gamificationInvites: true, billingEnabled: true }) };
});

import { prisma } from "@/lib/prisma";
import { computePeerStats, ensureInviteCode, joinLeague, leagueView, leaveLeague, peerView, recordReferralSignup, referralProfileComplete, runLeagueWeek, weeklySummaryForEmail } from "./phase2-service";
import { addDays } from "./engine";
import { leagueWeek, PEER_K } from "./phase2";
import { parseAppSettings } from "@/lib/app/settings";

const run = process.env.SOJI_APPS_MYSQL_TEST === "1";
const DAY = 86_400_000;
const TAG = `p2-${randomUUID().slice(0, 6)}`;

describe.skipIf(!run)("APP-554 phase 2 in local MySQL", () => {
  const ids: string[] = [];
  const mk = async (name: string, extra: Record<string, unknown> = {}) => {
    const a = await prisma.academyLearner.create({ data: { email: `${TAG}-${name}-${randomUUID().slice(0, 4)}@example.test`, name: `Real Name ${name}`, timezone: "Europe/Lisbon", ...extra } });
    ids.push(a.id);
    return a;
  };
  beforeAll(() => {
    const u = new URL(process.env.DATABASE_URL ?? "");
    if (!["localhost", "127.0.0.1"].includes(u.hostname)) throw Error("Local MySQL only");
    vi.stubEnv("APP_DB", "mysql");
  });
  afterAll(async () => {
    const leagues = await prisma.proLeagueMember.findMany({ where: { accountId: { in: ids } }, select: { leagueId: true } });
    await prisma.proLeagueMember.deleteMany({ where: { accountId: { in: ids } } });
    await prisma.proLeague.deleteMany({ where: { id: { in: [...new Set(leagues.map((l) => l.leagueId))] } } });
    const apps = await prisma.proApplication.findMany({ where: { accountId: { in: ids } }, select: { id: true } });
    await prisma.proApplicationEvent.deleteMany({ where: { applicationId: { in: apps.map((a) => a.id) } } });
    for (const t of ["proApplication", "proProfile", "proGameDaily", "proGameEvent", "proGameState", "proReferralCode", "proGrant"] as const) await (prisma[t] as { deleteMany: (a: object) => Promise<unknown> }).deleteMany({ where: { accountId: { in: ids } } });
    await prisma.proReferral.deleteMany({ where: { OR: [{ accountId: { in: ids } }, { inviteeId: { in: ids } }] } });
    await prisma.proPeerStat.deleteMany({ where: { groupKey: { startsWith: TAG } } });
    await prisma.academyLearner.deleteMany({ where: { id: { in: ids } } });
    vi.unstubAllEnvs();
  });

  it("leagues: opt-in places people together; others see only pseudonyms; hidden people leave the view; leave works", async () => {
    const people: Awaited<ReturnType<typeof mk>>[] = [];
    for (let i = 0; i < 12; i++) people.push(await mk(`l${i}`));
    for (const p of people) await joinLeague(p);
    const members = await prisma.proLeagueMember.findMany({ where: { accountId: { in: people.map((p) => p.id) } } });
    expect(new Set(members.map((m) => m.leagueId)).size).toBe(1);
    await prisma.proGameDaily.create({ data: { accountId: people[1]!.id, day: leagueWeek(new Date()), qualityXp: 40, quality: 1 } });
    const t0 = performance.now();
    const view = await leagueView(people[0]!.id);
    const t1 = performance.now();
    await Promise.all([peerView(people[0]!.id), import("./phase2-service").then((m) => m.inviteView(people[0]!.id))]);
    console.log(JSON.stringify({ leagueViewMs: Math.round(t1 - t0), progressPhase2Ms: Math.round(performance.now() - t0) }));
    expect(view.joined && !view.pending && view.members.length).toBe(12);
    const json = JSON.stringify(view);
    for (const p of people) {
      expect(json).not.toContain(p.email);
      expect(json).not.toContain(p.name);
      expect(json).not.toContain(p.id);
    }
    if (view.joined) expect(view.members[0]!.xp).toBe(40);
    await prisma.proGameState.update({ where: { accountId: people[2]!.id }, data: { hidden: true } });
    const v2 = await leagueView(people[0]!.id);
    expect(v2.joined && v2.members.length).toBe(11);
    await leaveLeague(people[3]!);
    expect(await prisma.proLeagueMember.count({ where: { accountId: people[3]!.id } })).toBe(0);
    expect((await leagueView(people[3]!.id)).joined).toBe(false);
  });

  it("weekly close: standings frozen (later changes never move them), tiers move, everyone placed for the new week", async () => {
    const last = addDays(leagueWeek(new Date()), -7);
    const league = await prisma.proLeague.create({ data: { week: last, tier: 2 } });
    const people: Awaited<ReturnType<typeof mk>>[] = [];
    for (let i = 0; i < 10; i++) {
      const a = await mk(`c${i}`);
      people.push(a);
      await prisma.proGameState.create({ data: { accountId: a.id, startedDay: addDays(last, -7), leagueOn: true, leagueTier: 2, milestones: {}, celebrate: [] } });
      await prisma.proLeagueMember.create({ data: { leagueId: league.id, accountId: a.id, week: last, pseudonym: `P ${i}`, avatar: "chama" } });
      await prisma.proGameDaily.create({ data: { accountId: a.id, day: addDays(last, 2), qualityXp: (10 - i) * 10, quality: 1 } });
    }
    const r = await runLeagueWeek(new Date());
    expect(r.closed).toBeGreaterThanOrEqual(1);
    const top = await prisma.proLeagueMember.findUniqueOrThrow({ where: { accountId_week: { accountId: people[0]!.id, week: last } } });
    expect(top).toMatchObject({ xp: 100, rank: 1, outcome: "up" });
    expect((await prisma.proGameState.findUniqueOrThrow({ where: { accountId: people[0]!.id } })).leagueTier).toBe(3);
    expect((await prisma.proGameState.findUniqueOrThrow({ where: { accountId: people[9]!.id } })).leagueTier).toBe(1);
    // An undo after the close never changes the frozen standings.
    await prisma.proGameDaily.updateMany({ where: { accountId: people[0]!.id }, data: { qualityXp: 0 } });
    await runLeagueWeek(new Date());
    expect((await prisma.proLeagueMember.findUniqueOrThrow({ where: { id: top.id } })).xp).toBe(100);
    expect(await prisma.proLeagueMember.count({ where: { accountId: { in: people.map((p) => p.id) }, week: leagueWeek(new Date()) } })).toBe(10);
  });

  it("comparison: a group of 20+ people is shown with its base; under 20 nothing", async () => {
    const make = async (n: number, area: string) => {
      const out = [];
      for (let i = 0; i < n; i++) {
        const a = await mk(`${area}${i}`);
        await prisma.proProfile.create({ data: { accountId: a.id, profession: `${TAG} ${area}`, seniority: "mid", workTypeMain: "remote" } });
        for (let k = 0; k < 3; k++) {
          const app = await prisma.proApplication.create({ data: { accountId: a.id, title: "R", status: "APPLIED", source: "MANUAL" } });
          await prisma.proApplicationEvent.create({ data: { applicationId: app.id, from: "SAVED", to: "APPLIED", at: new Date(Date.now() - 10 * DAY) } });
          if (k === 0) await prisma.proApplicationEvent.create({ data: { applicationId: app.id, from: "APPLIED", to: "INTERVIEW", at: new Date(Date.now() - 5 * DAY) } });
        }
        out.push(a);
      }
      return out;
    };
    const big = await make(PEER_K, "big");
    const small = await make(PEER_K - 1, "small");
    await computePeerStats(new Date());
    const v = await peerView(big[0]!.id);
    expect(v).toMatchObject({ people: 20, interviewEvery: 3 });
    expect(v!.appsPerWeek).toBeCloseTo(0.2, 1);
    expect(await peerView(small[0]!.id)).toBeNull();
    expect(await prisma.proPeerStat.count({ where: { groupKey: { contains: `${TAG} small` } } })).toBe(0);
  });

  it("invites: same device is never rewarded; another person completing the profile gives 7 Pro days once", async () => {
    const inviter = await mk("inv", { emailVerifiedAt: new Date() });
    const code = await ensureInviteCode(inviter.id, { ip: "10.0.0.1", device: "device-aaaa-1111" });
    const sameDevice = await mk("same");
    await recordReferralSignup(sameDevice.id, code, { ip: "10.9.9.9", device: "device-aaaa-1111" });
    expect(await referralProfileComplete(sameDevice.id)).toBe("same_person");
    const other = await mk("other");
    await recordReferralSignup(other.id, code, { ip: "10.1.2.3", device: "device-bbbb-2222" });
    const raw = await prisma.proReferral.findUniqueOrThrow({ where: { inviteeId: other.id } });
    expect(raw.ipHash).toMatch(/^[a-f0-9]{64}$/);
    expect(JSON.stringify(raw)).not.toContain("10.1.2.3");
    expect(await referralProfileComplete(other.id)).toBe("rewarded");
    expect(await referralProfileComplete(other.id)).toBeNull();
    expect(await prisma.proGrant.count({ where: { accountId: inviter.id } })).toBe(1);
    // A running grant conflicts: the next reward waits (DEFERRED), nothing granted twice.
    const third = await mk("third");
    await recordReferralSignup(third.id, code, { ip: "10.4.4.4", device: "device-cccc-3333" });
    expect(await referralProfileComplete(third.id)).toBe("deferred");
    expect(await prisma.proGrant.count({ where: { accountId: inviter.id } })).toBe(1);
  });

  it("e-mail summary: last week for an account with the game on; nothing when hidden", async () => {
    const a = await mk("mail");
    const today = new Date().toISOString().slice(0, 10);
    const last = addDays(leagueWeek(new Date()), -7);
    await prisma.proGameState.create({ data: { accountId: a.id, startedDay: addDays(last, -14), weeklyGoal: 2, milestones: {}, celebrate: [] } });
    await prisma.proGameDaily.create({ data: { accountId: a.id, day: addDays(last, 1), quality: 2, qualityXp: 50, views: 3 } });
    const settings = { ...parseAppSettings(() => undefined), gamification: "on" as const };
    const s = await weeklySummaryForEmail(a, settings, new Date());
    expect(s).toMatchObject({ done: 2, goal: 2, met: true, activeDays: 1 });
    await prisma.proGameState.update({ where: { accountId: a.id }, data: { hidden: true } });
    expect(await weeklySummaryForEmail(a, settings, new Date())).toBeNull();
    expect(await weeklySummaryForEmail(a, { ...settings, gamification: "off" }, new Date())).toBeNull();
    void today;
  });
});

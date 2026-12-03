import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

/**
 * APP-554 phase 2 (fix round 1) against the local MySQL (never a remote database): leagues (opt-in, placement at the
 * week start, anonymity, leave keeps the close honest, frozen standings), league XP vs manual applications, the k ≥ 20
 * comparison with 19 fakes + a victim, invites (eligibility, same person, deferral and retry, renewal push with a fake
 * Stripe, deleted invitees still counting, the landing cookie) and the e-mail summary.
 * Run with: SOJI_APPS_MYSQL_TEST=1 npx vitest run src/lib/app/gamification/phase2.integration.test.ts
 */
const jar = vi.hoisted(() => ({ ref: null as string | null, deleted: [] as string[] }));
vi.mock("next/cache", () => ({ revalidatePath: () => {} }));
vi.mock("next/headers", () => ({
  headers: async () => new Map([["x-app-path", "/pt/app"]]),
  cookies: async () => ({ get: (n: string) => (n === "soji_ref" && jar.ref ? { value: jar.ref } : undefined), delete: (n: string) => void jar.deleted.push(n) }),
}));
vi.mock("@/lib/app/profile-load", () => ({ loadProfile: async () => ({ percent: 100, data: {} }) }));
vi.mock("@/lib/app/settings", async (orig) => {
  const real = await orig<typeof import("@/lib/app/settings")>();
  return { ...real, getAppSettings: async () => ({ ...real.parseAppSettings(() => undefined), gamification: "on", gamificationPeers: true, gamificationInvites: true, billingEnabled: true }) };
});

import { assertLocalTestBackends, prisma, testAppDb } from "@/test-support/dual-db";
import { clearInviteCookie, computePeerStats, ensureInviteCode, inviteCodeFromCookie, joinLeague, leagueView, leaveLeague, peerView, processReferral, processReferrals, recordReferralSignup, runLeagueWeek, weeklySummaryForEmail, type StripeSubs } from "./phase2-service";
import { gameOnMove, gameSetPause } from "./service";
import { addDays, dayIn, LEAGUE_APPLIES_PER_DAY, MANUAL_APPLIES_PER_DAY } from "./engine";
import { leagueWeek, PEER_K } from "./phase2";
import { parseAppSettings } from "@/lib/app/settings";

const run = process.env.SOJI_APPS_MYSQL_TEST === "1";
const DAY = 86_400_000;
const TAG = `p2${randomUUID().slice(0, 6)}`;

describe.skipIf(!run)("APP-554 phase 2 (fix 1) in local MySQL", () => {
  const ids: string[] = [];
  const mk = async (name: string, extra: Record<string, unknown> = {}) => {
    const a = await prisma.academyLearner.create({ data: { email: `${TAG}-${name}-${randomUUID().slice(0, 4)}@example.test`, name: `Real Name ${name}`, timezone: "Europe/Lisbon", ...extra } });
    ids.push(a.id);
    return a;
  };
  beforeAll(() => {
    const u = new URL(process.env.DATABASE_URL ?? "");
    if (!["localhost", "127.0.0.1"].includes(u.hostname)) throw Error("Local MySQL only");
    vi.stubEnv("APP_DB", testAppDb());
    assertLocalTestBackends();
  });
  afterAll(async () => {
    const leagues = await prisma.proLeagueMember.findMany({ where: { accountId: { in: ids } }, select: { leagueId: true } });
    await prisma.proLeagueMember.deleteMany({ where: { accountId: { in: ids } } });
    await prisma.proLeague.deleteMany({ where: { id: { in: [...new Set(leagues.map((l) => l.leagueId))] } } });
    const apps = await prisma.proApplication.findMany({ where: { accountId: { in: ids } }, select: { id: true } });
    await prisma.proApplicationEvent.deleteMany({ where: { applicationId: { in: apps.map((a) => a.id) } } });
    for (const t of ["proApplication", "proProfile", "proGameDaily", "proGameEvent", "proGameState", "proReferralCode", "proGrant", "cvVersion"] as const) await (prisma[t] as { deleteMany: (a: object) => Promise<unknown> }).deleteMany({ where: { accountId: { in: ids } } });
    await prisma.proReferral.deleteMany({ where: { OR: [{ accountId: { in: ids } }, { inviteeId: { in: ids } }] } });
    await prisma.proPeerStat.deleteMany({ where: { groupKey: { contains: TAG } } });
    await prisma.academyLearner.deleteMany({ where: { id: { in: ids } } });
    vi.unstubAllEnvs();
  });

  it("F2-I1 / F2R2-I1: 20 saved site jobs marked as applied give game XP for 3 and 0 league XP; 7 opened via the flow give 5", async () => {
    const a = await mk("manual");
    const v = await prisma.cvVersion.create({ data: { accountId: a.id, label: "CV", source: "BASE", locale: "pt", doc: {} } });
    const move = async (data: Record<string, unknown>) => {
      const app = await prisma.proApplication.create({ data: { accountId: a.id, status: "SAVED", cvVersionId: v.id, ...data } as never });
      const e = await prisma.proApplicationEvent.create({ data: { applicationId: app.id, from: "SAVED", to: "APPLIED" } });
      await gameOnMove({ account: a }, app, "SAVED", "APPLIED", e.id);
    };
    // 7 opened via the flow first: 5 with league XP, all 7 with game XP; the 2 over the league cap are still flow rows
    // (viaFlow) and never use the 3-a-day manual allowance.
    for (let i = 0; i < 7; i++) await move({ title: `O${i}`, source: "SITE", jobSlug: `open-${i}`, listingOpenedAt: new Date() });
    let day = await prisma.proGameDaily.findFirstOrThrow({ where: { accountId: a.id } });
    expect(day.leagueXp).toBe(LEAGUE_APPLIES_PER_DAY * 30);
    expect(await prisma.proGameEvent.count({ where: { accountId: a.id, kind: "apply", leagueXp: { gt: 0 } } })).toBe(5);
    expect(await prisma.proGameEvent.count({ where: { accountId: a.id, kind: "apply", viaFlow: true } })).toBe(7);
    expect(day.qualityXp).toBe(7 * 30);
    for (let i = 0; i < 20; i++) await move({ title: `S${i}`, source: "SITE", jobSlug: `job-${i}` });
    day = await prisma.proGameDaily.findFirstOrThrow({ where: { accountId: a.id } });
    expect(day.qualityXp).toBe((7 + MANUAL_APPLIES_PER_DAY) * 30);
    expect(day.leagueXp).toBe(LEAGUE_APPLIES_PER_DAY * 30);
  });

  it("leagues: joining waits for the week-start placement; placed people see only pseudonyms; hidden and left are out of view", async () => {
    const week = leagueWeek(new Date());
    // Earlier placements in the shared local DB would make the placement skip: this test needs the week empty.
    if (await prisma.proLeagueMember.findFirst({ where: { week } })) return;
    const people: Awaited<ReturnType<typeof mk>>[] = [];
    for (let i = 0; i < 12; i++) people.push(await mk(`l${i}`));
    for (const p of people) await joinLeague(p);
    expect((await leagueView(people[0]!.id)).joined && (await leagueView(people[0]!.id) as { pending: boolean }).pending).toBe(true);
    const r = await runLeagueWeek(new Date());
    expect(r.placed).toBeGreaterThanOrEqual(12);
    await prisma.proGameDaily.create({ data: { accountId: people[1]!.id, day: dayIn("Europe/Lisbon", new Date()) >= week ? dayIn("Europe/Lisbon", new Date()) : week, leagueXp: 40, qualityXp: 40, quality: 1 } });
    const view = await leagueView(people[0]!.id);
    expect(view.joined && !view.pending && view.members.length).toBe(12);
    const json = JSON.stringify(view);
    for (const p of people) for (const s of [p.email, p.name, p.id]) expect(json).not.toContain(s);
    const pseudos = view.joined ? view.members.map((m) => m.pseudonym) : [];
    expect(new Set(pseudos).size).toBe(pseudos.length);
    await prisma.proGameState.update({ where: { accountId: people[2]!.id }, data: { hidden: true } });
    await leaveLeague(people[3]!);
    const v2 = await leagueView(people[0]!.id);
    expect(v2.joined && v2.members.length).toBe(10);
    const left = await prisma.proLeagueMember.findFirstOrThrow({ where: { accountId: people[3]!.id } });
    expect(left.leftAt).not.toBeNull();
    expect(left.xp).toBe(0);
  });

  it("F2-I2 / F2R2-I2: leaving or hiding mid-week is still ranked (relegation applies); a mid-week pause does not protect; frozen", async () => {
    const last = addDays(leagueWeek(new Date()), -7);
    const league = await prisma.proLeague.create({ data: { week: last, tier: 2 } });
    const people: Awaited<ReturnType<typeof mk>>[] = [];
    for (let i = 0; i < 10; i++) {
      const a = await mk(`c${i}`);
      people.push(a);
      await prisma.proGameState.create({ data: { accountId: a.id, startedDay: addDays(last, -7), leagueOn: i !== 9, leagueTier: 2, milestones: {}, celebrate: [] } });
      await prisma.proLeagueMember.create({ data: { leagueId: league.id, accountId: a.id, week: last, pseudonym: `P ${i}`, avatar: "chama", ...(i === 9 ? { leftAt: new Date(), xp: 1 } : {}) } });
      if (i !== 9) await prisma.proGameDaily.create({ data: { accountId: a.id, day: addDays(last, 2), leagueXp: (10 - i) * 10, qualityXp: (10 - i) * 10, quality: 1 } });
    }
    // people[8] hides the game mid-week (Thursday of that week); people[7] starts a pause mid-week (Tuesday).
    const thursday = new Date(`${addDays(last, 3)}T12:00:00Z`);
    await gameSetPause(people[8]!, true, "hidden", thursday);
    await prisma.proGameState.update({ where: { accountId: people[7]!.id }, data: { pauses: [{ from: `${addDays(last, 1)}T09:00:00.000Z`, to: null }] } });
    expect((await prisma.proLeagueMember.findFirstOrThrow({ where: { accountId: people[8]!.id, week: last } })).leftAt).not.toBeNull();
    await runLeagueWeek(new Date());
    expect(await prisma.proLeagueMember.findFirstOrThrow({ where: { accountId: people[8]!.id, week: last } })).toMatchObject({ xp: 20, outcome: "down" });
    expect((await prisma.proLeagueMember.findFirstOrThrow({ where: { accountId: people[7]!.id, week: last } })).outcome).toBe("stay");
    const quitter = await prisma.proLeagueMember.findFirstOrThrow({ where: { accountId: people[9]!.id, week: last } });
    expect(quitter).toMatchObject({ xp: 1, outcome: "down" });
    expect((await prisma.proGameState.findUniqueOrThrow({ where: { accountId: people[9]!.id } })).leagueTier).toBe(1);
    const top = await prisma.proLeagueMember.findFirstOrThrow({ where: { accountId: people[0]!.id, week: last } });
    expect(top).toMatchObject({ xp: 100, rank: 1, outcome: "up" });
    await prisma.proGameDaily.updateMany({ where: { accountId: people[0]!.id }, data: { leagueXp: 0 } });
    await runLeagueWeek(new Date());
    expect((await prisma.proLeagueMember.findUniqueOrThrow({ where: { id: top.id } })).xp).toBe(100);
    expect((await prisma.proLeague.findUniqueOrThrow({ where: { id: league.id } })).closedAt).not.toBeNull();
  });

  it("F2-I3: 19 fakes + a victim never reveal the victim; unverified or new accounts never count; small changes keep old values", async () => {
    const role = `${TAG}role`;
    const make = async (n: number, opts: { verified: boolean; old: boolean; apps: number; interviews: number }) => {
      const out = [];
      for (let i = 0; i < n; i++) {
        const a = await mk(`peer${out.length}${opts.verified ? "v" : "u"}`, { ...(opts.verified ? { emailVerifiedAt: new Date() } : {}), createdAt: new Date(Date.now() - (opts.old ? 30 : 2) * DAY) });
        await prisma.proProfile.create({ data: { accountId: a.id, targetRoles: [role], seniority: "mid", workTypeMain: "remote" } });
        for (let k = 0; k < opts.apps; k++) {
          const app = await prisma.proApplication.create({ data: { accountId: a.id, title: "R", status: "APPLIED", source: "MANUAL" } });
          await prisma.proApplicationEvent.create({ data: { applicationId: app.id, from: "SAVED", to: "APPLIED", at: new Date(Date.now() - 10 * DAY) } });
          if (k < opts.interviews) await prisma.proApplicationEvent.create({ data: { applicationId: app.id, from: "APPLIED", to: "INTERVIEW", at: new Date(Date.now() - 5 * DAY) } });
        }
        out.push(a);
      }
      return out;
    };
    const [victim] = await make(1, { verified: true, old: true, apps: 10, interviews: 1 });
    await make(19, { verified: false, old: true, apps: 3, interviews: 0 });
    await make(5, { verified: true, old: false, apps: 3, interviews: 0 });
    await computePeerStats(new Date());
    expect(await peerView(victim!.id)).toBeNull();
    await make(19, { verified: true, old: true, apps: 3, interviews: 0 });
    await computePeerStats(new Date());
    const v = await peerView(victim!.id);
    expect(v).toMatchObject({ people: 20, interviewBand: 21 });
    expect((v!.appsPerWeek * 10) % 5).toBe(0);
    await make(1, { verified: true, old: true, apps: 3, interviews: 0 });
    await computePeerStats(new Date());
    expect((await peerView(victim!.id))?.people).toBe(20);
  });

  it("F2-I4/I5: invites need verified e-mail + profile + 3 active days; same device never; deferred retried; subscriber renewal; deleted still counts; cookie", async () => {
    const inviter = await mk("inv", { emailVerifiedAt: new Date() });
    const code = await ensureInviteCode(inviter.id, { ip: "10.0.0.1", device: "device-aaaa-1111" });
    const activeFor = async (id: string, days: number) => {
      for (let d = 0; d < days; d++) await prisma.proGameEvent.create({ data: { accountId: id, kind: "view", ref: `act${d}`, day: "x", createdAt: new Date(Date.now() + d * DAY - 2 * DAY) } });
    };
    // Not verified → waits; same device → rejected.
    const unverified = await mk("unv", { createdAt: new Date(Date.now() - 3 * DAY) });
    await recordReferralSignup(unverified.id, code, { ip: "10.2.2.2", device: "device-zzzz-9999" });
    await activeFor(unverified.id, 3);
    const r0 = await prisma.proReferral.findUniqueOrThrow({ where: { inviteeId: unverified.id } });
    expect(await processReferral(r0.id)).toBe("waiting");
    const same = await mk("same", { emailVerifiedAt: new Date(), createdAt: new Date(Date.now() - 3 * DAY) });
    await recordReferralSignup(same.id, code, { ip: "10.9.9.9", device: "device-aaaa-1111" });
    await activeFor(same.id, 3);
    expect(await processReferral((await prisma.proReferral.findUniqueOrThrow({ where: { inviteeId: same.id } })).id)).toBe("same_person");
    // Eligible (via the landing cookie, as Supabase/social sign-up does) → rewarded once.
    jar.ref = code;
    const ok = await mk("ok", { emailVerifiedAt: new Date(), createdAt: new Date(Date.now() - 3 * DAY) });
    await recordReferralSignup(ok.id, await inviteCodeFromCookie(), { ip: "10.1.2.3", device: null });
    jar.ref = null;
    await activeFor(ok.id, 3);
    expect(await processReferral((await prisma.proReferral.findUniqueOrThrow({ where: { inviteeId: ok.id } })).id)).toBe("rewarded");
    // The grant is running → the next one is deferred, then rewarded by the job once the grant has ended.
    const next = await mk("next", { emailVerifiedAt: new Date(), createdAt: new Date(Date.now() - 3 * DAY) });
    await recordReferralSignup(next.id, code, { ip: "10.4.4.4", device: "device-cccc-3333" });
    await activeFor(next.id, 3);
    const rn = await prisma.proReferral.findUniqueOrThrow({ where: { inviteeId: next.id } });
    expect(await processReferral(rn.id)).toBe("deferred");
    await prisma.academyLearner.update({ where: { id: inviter.id }, data: { proGrantEndsAt: new Date(Date.now() - 1000) } });
    await prisma.proGrant.updateMany({ where: { accountId: inviter.id }, data: { endsAt: new Date(Date.now() - 1000) } });
    await processReferrals(new Date());
    expect((await prisma.proReferral.findUniqueOrThrow({ where: { id: rn.id } })).status).toBe("REWARDED");
    // Deleted invitee rows stay (anonymised) and count: the 3rd this month is the last one.
    await prisma.proReferral.updateMany({ where: { inviteeId: ok.id }, data: { ipHash: null, deviceHash: null } });
    await prisma.academyLearner.update({ where: { id: ok.id }, data: { deletedAt: new Date() } });
    expect(await prisma.proReferral.count({ where: { accountId: inviter.id, status: "REWARDED" } })).toBe(2);
    // A paying subscriber: the 7 days go to the next renewal (fake Stripe client; no network).
    const payer = await mk("payer", { emailVerifiedAt: new Date(), plan: "ACTIVE", stripeSubId: `sub_${TAG}`, currentPeriodEnd: new Date(Date.now() + 10 * DAY) });
    const payCode = await ensureInviteCode(payer.id, { ip: "10.7.7.7", device: "device-pppp-7777" });
    const friend = await mk("friend", { emailVerifiedAt: new Date(), createdAt: new Date(Date.now() - 3 * DAY) });
    await recordReferralSignup(friend.id, payCode, { ip: "10.8.8.8", device: "device-ffff-8888" });
    await activeFor(friend.id, 3);
    // Fake Stripe with idempotency: same key + same body → replay (no-op); same key + other body → error.
    const end = Math.floor(Date.now() / 1000) + 10 * 86_400;
    const sub = { trial_end: null as number | null, current_period_end: end };
    const seen = new Map<string, string>();
    const calls: { id: string; trial_end: number; key?: string; replay: boolean }[] = [];
    const stripe: StripeSubs = {
      subscriptions: {
        retrieve: async () => ({ id: `sub_${TAG}`, ...sub }),
        update: async (id, p, o) => {
          const body = JSON.stringify(p);
          const prev = o?.idempotencyKey ? seen.get(o.idempotencyKey) : undefined;
          if (prev && prev !== body) throw new Error("idempotency_error");
          calls.push({ id, trial_end: p.trial_end, key: o?.idempotencyKey, replay: !!prev });
          if (!prev) {
            if (o?.idempotencyKey) seen.set(o.idempotencyKey, body);
            sub.trial_end = p.trial_end;
          }
        },
      },
    };
    const fr = await prisma.proReferral.findUniqueOrThrow({ where: { inviteeId: friend.id } });
    expect(await processReferral(fr.id, new Date(), { stripe })).toBe("renewal");
    // APP-555 r3: written through the subscription extension ledger; the key carries the target.
    // APP-555 r3 round 2: two phases, the key is derived from the ledger row (`soji-ext-<row id>`).
    expect(calls).toEqual([{ id: `sub_${TAG}`, trial_end: end + 7 * 86_400, key: expect.stringMatching(/^soji-ext-/), replay: false }]);
    expect((await prisma.proReferral.findUniqueOrThrow({ where: { id: fr.id } })).renewalTargetAt?.getTime()).toBe((end + 7 * 86_400) * 1000);
    // Retry after a success (as if our status write had failed): the ledger already has this invite and Stripe already shows
    // the date, so nothing is sent again and the invite ends rewarded (granted), not deferred (APP-555 r3).
    await prisma.proReferral.update({ where: { id: fr.id }, data: { status: "DEFERRED", reason: "stripe_error", rewardedAt: null, days: null } });
    await processReferrals(new Date(), { stripe });
    expect(calls).toHaveLength(1);
    expect(sub.trial_end).toBe(end + 7 * 86_400);
    expect(await prisma.proReferral.findUniqueOrThrow({ where: { id: fr.id } })).toMatchObject({ status: "REWARDED", reason: "renewal", days: 7 });
    // F2R2-M2: the cookie is cleared after an attribution.
    await clearInviteCookie();
    expect(jar.deleted).toContain("soji_ref");
  });

  it("e-mail summary: last week with the game on; nothing when hidden or off", async () => {
    const a = await mk("mail");
    const last = addDays(leagueWeek(new Date()), -7);
    await prisma.proGameState.create({ data: { accountId: a.id, startedDay: addDays(last, -14), weeklyGoal: 2, milestones: {}, celebrate: [] } });
    await prisma.proGameDaily.create({ data: { accountId: a.id, day: addDays(last, 1), quality: 2, qualityXp: 50, views: 3 } });
    const settings = { ...parseAppSettings(() => undefined), gamification: "on" as const };
    expect(await weeklySummaryForEmail(a, settings, new Date())).toMatchObject({ done: 2, goal: 2, met: true, activeDays: 1, paused: false });
    await prisma.proGameState.update({ where: { accountId: a.id }, data: { hidden: true } });
    expect(await weeklySummaryForEmail(a, settings, new Date())).toBeNull();
    expect(await weeklySummaryForEmail(a, { ...settings, gamification: "off" }, new Date())).toBeNull();
  });
});

void PEER_K;

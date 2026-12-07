import { headers } from "next/headers";
import { appDb } from "@/lib/app/db";
import type { AppSettings } from "@/lib/app/settings";
import { gamificationOn } from "./gate";
import { addDays, dayIn, emptyDay, isActiveDay, pausedDays, pausedNow, readPauses, weekOf, type Day, type DayRow } from "./engine";
import { appSettingsCached, ensureState, freezeLeagueMember, goalFn } from "./service";
import {
  aggregatePeers,
  closeStandings,
  planLeagues,
  uniquePseudonym,
  LEAGUE_SIZE,
  LEAGUE_ZONE,
  leagueWeek,
  leagueXp,
  liveOrder,
  nextTier,
  PEER_DAYS,
  PEER_K,
  PEER_MIN_AGE_DAYS,
  PEER_MIN_APPS,
  peerGroupKey,
  peerUpdateAllowed,
  weekSummary,
  type WeekSummary,
} from "./phase2";

/**
 * APP-554 phase 2 · server side of leagues, the anonymous comparison and the e-mail summary (invites: src/lib/app/invites).
 * - Reads are bounded (one league of ≤ 30 people; one snapshot row); nothing is aggregated across accounts in a request.
 * - Writes happen only in actions (join, leave) and in the weekly job.
 */
type Account = { id: string; email?: string | null; timezone?: string | null };
const tzOf = (a: Account) => a.timezone || "Europe/Lisbon";
const devQuery = async (name: string) => {
  if (process.env.NODE_ENV !== "development") return null;
  try {
    const p = (await headers()).get("x-app-path") ?? "";
    const i = p.indexOf("?");
    return i < 0 ? null : new URLSearchParams(p.slice(i + 1)).get(name);
  } catch {
    return null;
  }
};

// ── Leagues ───────────────────────────────────────────────────────────────────────────────────────────────────────

export type LeagueRow = { pseudonym: string; avatar: string; xp: number; rank: number | null; paused: boolean; me: boolean };
export type LeagueView = { joined: false } | { joined: true; week: Day; tier: number; members: LeagueRow[]; pending: boolean; meRank: number | null; meXp: number; meQuality: number };

/**
 * Progresso › Liga: the person's league of the running week (only pseudonyms; hidden people and people who left are out
 * of the view). Opted in but not placed yet (membership is fixed at the week start) → `pending` until next Monday.
 */
export async function leagueView(accountId: string, now = new Date()): Promise<LeagueView> {
  const st = await appDb().proGameState.findUnique({ where: { accountId }, select: { leagueOn: true, leagueTier: true } });
  if (!st?.leagueOn) return { joined: false };
  const week = leagueWeek(now);
  const mine = await appDb().proLeagueMember.findUnique({ where: { accountId_week: { accountId, week } } });
  if (!mine || mine.leftAt) return { joined: true, week, tier: st.leagueTier, members: [], pending: true, meRank: null, meXp: 0, meQuality: 0 };
  const members = await appDb().proLeagueMember.findMany({ where: { leagueId: mine.leagueId }, take: LEAGUE_SIZE + 5 });
  const ids = members.map((m) => m.accountId);
  const [states, rows, zones] = await Promise.all([
    appDb().proGameState.findMany({ where: { accountId: { in: ids } }, select: { accountId: true, hidden: true, pauses: true } }),
    appDb().proGameDaily.findMany({ where: { accountId: { in: ids }, day: { gte: week, lte: addDays(week, 6) } }, select: { accountId: true, day: true, leagueXp: true, quality: true } }),
    appDb().academyLearner.findMany({ where: { id: { in: ids } }, select: { id: true, timezone: true } }),
  ]);
  const tz = new Map(zones.map((a) => [a.id, a.timezone || LEAGUE_ZONE]));
  const byId = new Map(states.map((x) => [x.accountId, x]));
  const visible = members.filter((m) => m.accountId === accountId || (!byId.get(m.accountId)?.hidden && !m.leftAt));
  const ordered = liveOrder(
    visible.map((m) => {
      const x = byId.get(m.accountId);
      // F2-M6: an expired pause no longer shows "Em pausa"; F2R2-I2: only a pause that started before the week counts.
      const zone = tz.get(m.accountId) ?? LEAGUE_ZONE;
      const paused = !!x && !m.leftAt && pausedNow(readPauses(x.pauses).filter((p) => p.kind !== "hidden" && dayIn(zone, new Date(p.from)) < week), now);
      return { id: m.id, me: m.accountId === accountId, pseudonym: m.pseudonym, avatar: m.avatar, xp: leagueXp(rows.filter((r) => r.accountId === m.accountId), week), paused };
    }),
  );
  const me = ordered.find((m) => m.me)!;
  return {
    joined: true,
    week,
    tier: st.leagueTier,
    pending: false,
    meRank: me.rank,
    meXp: me.xp,
    // M3: quality actions in the same league week, for the "open the listing from SOJI" hint.
    meQuality: rows.filter((r) => r.accountId === accountId && r.day >= week && r.day <= addDays(week, 6)).reduce((n, r) => n + r.quality, 0),
    members: ordered.map((m) => ({ pseudonym: m.pseudonym, avatar: m.avatar, xp: m.xp, rank: m.rank, paused: m.paused, me: m.me })),
  };
}

/** "Entrar" (opt-in): membership is fixed at the week start, so the person is placed at the next weekly placement. */
export async function joinLeague(account: Account, now = new Date()) {
  await ensureState(account.id, dayIn(tzOf(account), now), []);
  await appDb().proGameState.update({ where: { accountId: account.id }, data: { leagueOn: true } });
}

/**
 * "Sair" (F2-I2): out of the view at once and out of next week, but this week's membership stays with the XP frozen at
 * the moment of leaving, so the close still ranks the person (relegation applies) and the league size stays the same.
 */
export async function leaveLeague(account: Account, now = new Date()) {
  await appDb().proGameState.updateMany({ where: { accountId: account.id }, data: { leagueOn: false } });
  await freezeLeagueMember(account.id, now);
}

/**
 * Weekly job, from Monday 12:00 UTC (F2-M3):
 * 1. Closes every league of earlier weeks, oldest first, one transaction per league (F2-M5: atomic and resumable — a
 *    failure leaves that league open for the next run). XP, rank and outcome are frozen; tiers move. Members who left
 *    or hid the game keep the XP frozen at that moment and are ranked (F2R2-I2); "paused" (place and tier kept) only
 *    for a pause that started before the week did and covers 4+ days of it. Size and the 10-person minimum always come
 *    from the week-start membership (every member row, left or not).
 * 2. Places this week's members once (everyone opted in and not hidden), with `planLeagues` (deterministic, even split).
 */
export async function runLeagueWeek(now = new Date()) {
  const week = leagueWeek(now);
  let closed = 0;
  const open = await appDb().proLeague.findMany({ where: { week: { lt: week }, closedAt: null }, orderBy: [{ week: "asc" }, { id: "asc" }] });
  for (const league of open) {
    const members = await appDb().proLeagueMember.findMany({ where: { leagueId: league.id } });
    const ids = members.map((m) => m.accountId);
    const [states, rows, accounts] = await Promise.all([
      appDb().proGameState.findMany({ where: { accountId: { in: ids } }, select: { accountId: true, hidden: true, pauses: true } }),
      appDb().proGameDaily.findMany({ where: { accountId: { in: ids }, day: { gte: league.week, lte: addDays(league.week, 6) } }, select: { accountId: true, day: true, leagueXp: true } }),
      appDb().academyLearner.findMany({ where: { id: { in: ids } }, select: { id: true, timezone: true } }),
    ]);
    const tz = new Map(accounts.map((a) => [a.id, a.timezone || LEAGUE_ZONE]));
    const byId = new Map(states.map((x) => [x.accountId, x]));
    const standings = closeStandings(
      members.map((m) => {
        if (m.leftAt) return { id: m.id, xp: m.xp ?? 0, paused: false };
        const x = byId.get(m.accountId);
        const zone = tz.get(m.accountId) ?? LEAGUE_ZONE;
        const xp = leagueXp(rows.filter((r) => r.accountId === m.accountId), league.week);
        // Hidden without a frozen row (older data): ranked like someone who left, with this week's XP.
        if (x?.hidden) return { id: m.id, xp, paused: false };
        const before = readPauses(x?.pauses).filter((p) => p.kind !== "hidden" && dayIn(zone, new Date(p.from)) < league.week);
        const pausedCount = pausedDays(before, zone, league.week, addDays(league.week, 6), now).size;
        return { id: m.id, xp, paused: pausedCount >= 4 };
      }),
      league.tier,
    );
    const done = await appDb().$transaction(async (tx) => {
      const claim = await tx.proLeague.updateMany({ where: { id: league.id, closedAt: null }, data: { closedAt: now } });
      if (!claim.count) return false;
      for (const st of standings) {
        const m = members.find((x) => x.id === st.id)!;
        await tx.proLeagueMember.update({ where: { id: st.id }, data: { xp: st.xp, rank: st.rank, outcome: st.outcome } });
        await tx.proGameState.updateMany({ where: { accountId: m.accountId }, data: { leagueTier: nextTier(league.tier, st.outcome) } });
      }
      return true;
    });
    if (done) closed++;
  }
  // Placement, once per week (membership fixed at the week start).
  let placed = 0;
  if (!(await appDb().proLeagueMember.findFirst({ where: { week }, select: { id: true } }))) {
    const people = await appDb().proGameState.findMany({ where: { leagueOn: true, hidden: false }, select: { accountId: true, leagueTier: true } });
    for (const plan of planLeagues(people.map((p) => ({ accountId: p.accountId, tier: p.leagueTier })), week)) {
      await appDb().proLeague.createMany({ data: [{ id: plan.leagueId, week, tier: plan.tier }], skipDuplicates: true });
      const taken = new Set<string>();
      const data = plan.members.map((accountId) => {
        const p = uniquePseudonym(accountId, week, taken);
        taken.add(p.pseudonym);
        return { leagueId: plan.leagueId, accountId, week, pseudonym: p.pseudonym, avatar: p.avatar };
      });
      placed += (await appDb().proLeagueMember.createMany({ data, skipDuplicates: true })).count;
    }
  }
  return { week, closed, placed };
}

// ── Anonymous comparison ──────────────────────────────────────────────────────────────────────────────────────────

/** The comparison switch (`gamification_peers`, off by default; development: `?peers=on`). */
export async function peersOn(settings?: AppSettings) {
  const q = await devQuery("peers");
  if (q === "on" || q === "off") return q === "on";
  return (settings ?? (await appSettingsCached())).gamificationPeers;
}

export type PeerView = { people: number; appsPerWeek: number; interviewBand: number } | null;

/** One snapshot row for the person's group, only with k ≥ 20; never computed in the request. */
export async function peerView(accountId: string): Promise<PeerView> {
  if (!(await peersOn())) return null;
  const p = await appDb().proProfile.findUnique({ where: { accountId }, select: { professionEsco: true, seniority: true, workTypeMain: true, targetRoles: true } });
  const key = p ? peerGroupKey(p) : null;
  if (!key) return null;
  const row = await appDb().proPeerStat.findUnique({ where: { groupKey: key } });
  if (!row || row.people < PEER_K) return null;
  return { people: row.people, appsPerWeek: row.appsPerWeek10 / 10, interviewBand: row.interviewEvery ?? 21 };
}

/**
 * Weekly job (F2-I3): per-person counts of the last 90 days (applications and interviews, from the application history),
 * only for accounts with a verified e-mail, 14+ days old and 3+ applications; grouped by controlled values and reduced
 * to groups of at least 20 people. A group's published values change only when it moved by 5+ people; groups that fell
 * under 20 are removed. Runs only with the switch on, never in a request.
 */
export async function computePeerStats(now = new Date()) {
  const since = new Date(now.getTime() - PEER_DAYS * 86_400_000);
  const events = await appDb().proApplicationEvent.findMany({ where: { at: { gte: since }, to: { in: ["APPLIED", "INTERVIEW", "TEST"] } }, select: { applicationId: true, to: true } });
  const appIds = [...new Set(events.map((e) => e.applicationId))];
  const owner = new Map<string, string>();
  for (let i = 0; i < appIds.length; i += 1000) {
    for (const a of await appDb().proApplication.findMany({ where: { id: { in: appIds.slice(i, i + 1000) } }, select: { id: true, accountId: true } })) owner.set(a.id, a.accountId);
  }
  const counts = new Map<string, { apps: Set<string>; interviews: Set<string> }>();
  for (const e of events) {
    const acc = owner.get(e.applicationId);
    if (!acc) continue;
    const c = counts.get(acc) ?? { apps: new Set(), interviews: new Set() };
    (e.to === "APPLIED" ? c.apps : c.interviews).add(e.applicationId);
    counts.set(acc, c);
  }
  const candidates = [...counts.keys()].filter((id) => counts.get(id)!.apps.size >= PEER_MIN_APPS);
  const eligible = new Set<string>();
  const oldest = new Date(now.getTime() - PEER_MIN_AGE_DAYS * 86_400_000);
  for (let i = 0; i < candidates.length; i += 1000) {
    for (const a of await appDb().academyLearner.findMany({ where: { id: { in: candidates.slice(i, i + 1000) }, deletedAt: null, emailVerifiedAt: { not: null }, createdAt: { lte: oldest } }, select: { id: true } })) eligible.add(a.id);
  }
  const ids = [...eligible];
  const profiles = new Map<string, string>();
  for (let i = 0; i < ids.length; i += 1000) {
    for (const p of await appDb().proProfile.findMany({ where: { accountId: { in: ids.slice(i, i + 1000) } }, select: { accountId: true, professionEsco: true, seniority: true, workTypeMain: true, targetRoles: true } })) {
      const k = peerGroupKey(p);
      if (k) profiles.set(p.accountId, k);
    }
  }
  const stats = aggregatePeers(ids.filter((id) => profiles.has(id)).map((id) => ({ key: profiles.get(id)!, apps: counts.get(id)!.apps.size, interviews: counts.get(id)!.interviews.size })));
  let kept = 0;
  for (const st of stats) {
    const prev = await appDb().proPeerStat.findUnique({ where: { groupKey: st.groupKey }, select: { people: true } });
    if (!peerUpdateAllowed(prev?.people ?? null, st.people)) {
      kept++;
      continue;
    }
    await appDb().proPeerStat.upsert({ where: { groupKey: st.groupKey }, create: { ...st, computedAt: now }, update: { ...st, computedAt: now } });
  }
  await appDb().proPeerStat.deleteMany({ where: { groupKey: { notIn: stats.length ? stats.map((x) => x.groupKey) : ["-"] } } });
  return { groups: stats.length, kept, people: ids.length };
}

// ── Monday summary in the weekly e-mail ───────────────────────────────────────────────────────────────────────────

/**
 * Last week's summary for the weekly "For you" e-mail (no new e-mail). Only with the game on for the account (no request:
 * the switch and preview list are read from the settings), not hidden, and with the game started before last week ended.
 * The caller already respects the e-mail preference (`weeklyMatch`).
 */
// F2-M7: since APP-539 every account sees the v2 App, so "v2 + game on + not hidden" is the switch/preview and `hidden`.
export async function weeklySummaryForEmail(account: Account & { email: string }, settings: AppSettings, now = new Date()): Promise<WeekSummary | null> {
  if (!gamificationOn(settings, account, {})) return null;
  const st = await appDb().proGameState.findUnique({ where: { accountId: account.id } });
  if (!st || st.hidden) return null;
  const today = dayIn(tzOf(account), now);
  const last = addDays(weekOf(today), -7);
  if ((st.startedDay ?? today) > addDays(last, 6)) return null;
  const rows = await appDb().proGameDaily.findMany({ where: { accountId: account.id, day: { gte: last, lte: addDays(last, 6) } } });
  const answers = await appDb().proProfile.findUnique({ where: { accountId: account.id }, select: { goal: true, goalMain: true, startWhen: true } });
  const { suggestedGoal } = await import("./engine");
  const goal = goalFn(st, suggestedGoal(answers?.goalMain ?? answers?.goal ?? null, answers?.startWhen ?? null))(last);
  const pausedLast = pausedDays(readPauses(st.pauses), tzOf(account), last, addDays(last, 6), now).size;
  return weekSummary(rows.map((r) => ({ ...emptyDay(r.day), ...r })) as DayRow[], last, goal, isActiveDay, pausedLast);
}

// ── Invite renewal push (kept for the APP-555 ledger sandbox suite) ─────────────────────────────────────────────────

/** Pushes the next renewal of a Stripe subscription (trial_end, no proration). Injected client: sandbox tests only. */
export type StripeSubs = {
  subscriptions: {
    retrieve: (id: string) => Promise<{ id: string; trial_end?: number | null; current_period_end?: number | null; cancel_at?: number | null; metadata?: Record<string, string> | null; items?: { data?: { current_period_end?: number | null }[] } }>;
    update: (id: string, p: { trial_end: number; proration_behavior: "none"; metadata?: Record<string, string>; cancel_at?: number }, o?: { idempotencyKey?: string }) => Promise<unknown>;
  };
};

/**
 * `days` of an invite on the subscription's extension ledger (subscription-extensions.ts), by invite id. The invites feature
 * (src/lib/app/invites/service.ts) adds whole months through the same ledger; this days variant stays for the APP-555
 * sandbox suite that exercises the ledger with invite rows.
 */
export async function extendRenewal(stripe: StripeSubs, subId: string, days: number, refId: string, now = new Date()) {
  const ref = await appDb().proReferral.findUnique({ where: { id: refId }, select: { accountId: true } });
  if (!ref) throw new Error("invite not found");
  const { addExtension } = await import("../subscription-extensions");
  const out = await addExtension(stripe as unknown as import("../subscription-extensions").ExtStripe, { id: subId, accountId: ref.accountId }, {
    kind: "INVITE", ref: refId, seconds: () => days * 86_400,
  }, now);
  await appDb().proReferral.update({ where: { id: refId }, data: { renewalTargetAt: new Date(out.target * 1000) } });
}

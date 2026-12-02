import { createHmac, randomInt } from "node:crypto";
import { headers } from "next/headers";
import { appDb } from "@/lib/app/db";
import type { AppSettings } from "@/lib/app/settings";
import { loadProfile } from "@/lib/app/profile-load";
import { grantConflict, grantTransaction, lockGrantAccount, writeGrant } from "@/lib/app/pro-grant";
import { gamificationOn } from "./gate";
import { REFERRAL_COOKIE } from "./invite-cookie";
import { addDays, dayIn, emptyDay, isActiveDay, pausedDays, pausedNow, readPauses, weekOf, type Day, type DayRow } from "./engine";
import { appSettingsCached, ensureState, freezeLeagueMember, goalFn } from "./service";
import {
  aggregatePeers,
  closeStandings,
  planLeagues,
  uniquePseudonym,
  isReferralCode,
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
  readSignals,
  REFERRAL_DAYS,
  REFERRAL_ACTIVE_DAYS,
  REFERRAL_ACTIVE_WINDOW_DAYS,
  REFERRAL_EXPIRE_DAYS,
  activeDaysWithin,
  referralDecision,
  weekSummary,
  withSignal,
  type WeekSummary,
} from "./phase2";

/**
 * APP-554 phase 2 · server side of leagues, the anonymous comparison, the e-mail summary and invites.
 * - Reads are bounded (one league of ≤ 30 people; one snapshot row); nothing is aggregated across accounts in a request.
 * - Writes happen only in actions (join, leave, copy the invite link, sign up, profile complete) and in the weekly job.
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

// ── Invites ───────────────────────────────────────────────────────────────────────────────────────────────────────

/** Invites switch: `gamification_invites` AND billing on (Pro days only make sense with billing). Development: `?invites=on`. */
export async function invitesOn(settings?: AppSettings) {
  const q = await devQuery("invites");
  if (q === "on" || q === "off") return q === "on";
  const s = settings ?? (await appSettingsCached());
  return s.gamificationInvites && s.billingEnabled;
}

function secret() {
  const s = process.env.AUTH_SECRET ?? process.env.NEXTAUTH_SECRET ?? process.env.CRON_SECRET;
  if (!s) throw new Error("No signing secret configured");
  return s;
}
/** Stable HMAC of a signal (IP or device id): comparable, not reversible; the raw value is never stored. */
export const signalHash = (kind: "ip" | "device", value: string | null | undefined) => (value ? createHmac("sha256", `${secret()}:ref-${kind}`).update(value).digest("hex") : null);
const ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const newCode = () => Array.from({ length: 8 }, () => ALPHABET[randomInt(ALPHABET.length)]).join("");

export type InviteView = { code: string | null; pending: number; rewarded: number; rewardedThisMonth: number; subscriber: boolean; billing: boolean };

export async function inviteView(accountId: string, now = new Date()): Promise<InviteView | null> {
  if (!(await invitesOn())) return null;
  const month = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
  const [code, pending, rewarded, thisMonth, acc, settings] = await Promise.all([
    appDb().proReferralCode.findUnique({ where: { accountId }, select: { code: true } }),
    appDb().proReferral.count({ where: { accountId, status: { in: ["PENDING", "DEFERRED"] } } }),
    appDb().proReferral.count({ where: { accountId, status: "REWARDED" } }),
    appDb().proReferral.count({ where: { accountId, status: "REWARDED", rewardedAt: { gte: month } } }),
    appDb().academyLearner.findUnique({ where: { id: accountId }, select: { plan: true, stripeSubId: true } }),
    appSettingsCached(),
  ]);
  return { code: code?.code ?? null, pending, rewarded, rewardedThisMonth: thisMonth, subscriber: !!acc?.stripeSubId && ["ACTIVE", "PAST_DUE"].includes(acc.plan), billing: settings.billingEnabled };
}

/** "Criar o meu link" / "Copiar": the code (created once) and the inviter's hashed signals for the same-person check. */
export async function ensureInviteCode(accountId: string, signals: { ip: string | null; device: string | null }): Promise<string> {
  const ip = signalHash("ip", signals.ip);
  const device = signalHash("device", signals.device);
  const found = await appDb().proReferralCode.findUnique({ where: { accountId } });
  if (found) {
    await appDb().proReferralCode.update({ where: { accountId }, data: { signals: withSignal(readSignals(found.signals), ip, device) } });
    return found.code;
  }
  for (let i = 0; i < 5; i++) {
    const code = newCode();
    const r = await appDb().proReferralCode.createMany({ data: [{ accountId, code, signals: withSignal({ ip: [], device: [] }, ip, device) }], skipDuplicates: true });
    if (r.count) return code;
    const again = await appDb().proReferralCode.findUnique({ where: { accountId } });
    if (again) return again.code;
  }
  throw new Error("could not create an invite code");
}

/** The invite cookie of this request (set by the proxy on the invite landing), for any sign-up path (F2-I5). */
export async function inviteCodeFromCookie(): Promise<string | null> {
  try {
    const { cookies } = await import("next/headers");
    const v = (await cookies()).get(REFERRAL_COOKIE)?.value ?? null;
    return isReferralCode(v) ? v : null;
  } catch {
    return null;
  }
}

/** Sign-up with an invite code (form field, or the landing cookie for Supabase Auth and social sign-up): PENDING, hashed signals. */
/** Links the new account to the inviter. Returns whether the account is now attributed (so the cookie can be cleared). */
export async function recordReferralSignup(inviteeId: string, ref: unknown, signals: { ip: string | null; device: string | null }): Promise<boolean> {
  if (!isReferralCode(ref) || !(await invitesOn())) return false;
  const code = await appDb().proReferralCode.findUnique({ where: { code: ref } });
  if (!code || code.accountId === inviteeId) return false;
  await appDb().proReferral.createMany({ data: [{ accountId: code.accountId, inviteeId, ipHash: signalHash("ip", signals.ip), deviceHash: signalHash("device", signals.device), status: "PENDING" }], skipDuplicates: true });
  return true;
}

/** F2R2-M2 · forgets the invite cookie after a successful attribution (server actions and route handlers). */
export async function clearInviteCookie() {
  try {
    const { cookies } = await import("next/headers");
    (await cookies()).delete(REFERRAL_COOKIE);
  } catch {
    /* read-only context: the cookie simply expires */
  }
}

/** Days with something done by the invited account in its first 14 days (applications, CV edits, game actions, money). */
async function inviteeActiveDays(inviteeId: string, from: Date): Promise<number> {
  const to = new Date(from.getTime() + REFERRAL_ACTIVE_WINDOW_DAYS * 86_400_000);
  const apps = await appDb().proApplication.findMany({ where: { accountId: inviteeId }, select: { id: true }, take: 500 });
  const [events, cvs, ledger, money] = await Promise.all([
    apps.length ? appDb().proApplicationEvent.findMany({ where: { applicationId: { in: apps.map((a) => a.id) }, at: { gte: from, lte: to } }, select: { at: true } }) : [],
    appDb().cvVersion.findMany({ where: { accountId: inviteeId, updatedAt: { gte: from, lte: to } }, select: { updatedAt: true } }),
    appDb().proGameEvent.findMany({ where: { accountId: inviteeId, createdAt: { gte: from, lte: to } }, select: { createdAt: true } }),
    appDb().finEntry.findMany({ where: { accountId: inviteeId, createdAt: { gte: from, lte: to } }, select: { createdAt: true } }),
  ]);
  return activeDaysWithin([...events.map((e) => e.at), ...cvs.map((c) => c.updatedAt), ...ledger.map((l) => l.createdAt), ...money.map((m) => m.createdAt)], from, REFERRAL_ACTIVE_WINDOW_DAYS);
}

/** Pushes the next renewal of a Stripe subscription by `days` (trial_end, no proration). Injected client: sandbox tests only. */
export type StripeSubs = {
  subscriptions: {
    retrieve: (id: string) => Promise<{ trial_end?: number | null; current_period_end?: number | null; metadata?: Record<string, string> | null; items?: { data?: { current_period_end?: number | null }[] } }>;
    update: (id: string, p: { trial_end: number; proration_behavior: "none"; metadata?: Record<string, string> }, o?: { idempotencyKey?: string }) => Promise<unknown>;
  };
};

/** Invite ids already added to a subscription's renewal (Stripe metadata `inviteRenewals`, last 10). */
const appliedInvites = (meta: Record<string, string> | null | undefined) => (meta?.inviteRenewals ?? "").split(",").filter(Boolean);

/**
 * F2R2-M2 / round 3 · retry-safe: the target `trial_end` is computed once (first attempt) and stored on the invite
 * (`renewalTargetAt`); every attempt sends the same body with the same idempotency key (`invite-renewal-<invite id>`),
 * so a retry after a success matches the first request (Stripe replays it) and never adds the days twice.
 * APP-555 r3 (with the founder free month, which also moves trial_end): the base is the subscription's end at the moment of
 * the push (a free month already applied is included, so the 7 days land after it). The invite id is recorded in the
 * subscription metadata in the same call: a retry that finds it does nothing. If something else moved the end later after the
 * first attempt failed (the free month), the target is recomputed from the new end, with a key of its own.
 */
export async function extendRenewal(stripe: StripeSubs, subId: string, days: number, refId: string) {
  const sub = await stripe.subscriptions.retrieve(subId);
  const done = appliedInvites(sub.metadata);
  if (done.includes(refId)) return;
  const end = Math.max(sub.trial_end ?? 0, sub.current_period_end ?? 0, sub.items?.data?.[0]?.current_period_end ?? 0);
  if (!end) throw new Error("no period end");
  const stored = (await appDb().proReferral.findUnique({ where: { id: refId }, select: { renewalTargetAt: true } }))?.renewalTargetAt ?? null;
  let target = stored ? Math.floor(stored.getTime() / 1000) : null;
  let key = `invite-renewal-${refId}`;
  if (target == null) {
    await appDb().proReferral.updateMany({ where: { id: refId, renewalTargetAt: null }, data: { renewalTargetAt: new Date((end + days * 86_400) * 1000) } });
    target = Math.floor((await appDb().proReferral.findUniqueOrThrow({ where: { id: refId }, select: { renewalTargetAt: true } })).renewalTargetAt!.getTime() / 1000);
  } else if (target < end) {
    // Not applied (no marker) and the end moved past the old target since: add the days to the new end.
    target = end + days * 86_400;
    await appDb().proReferral.update({ where: { id: refId }, data: { renewalTargetAt: new Date(target * 1000) } });
    key = `invite-renewal-${refId}-${target}`;
  }
  const inviteRenewals = [...done, refId].slice(-10).join(",");
  await stripe.subscriptions.update(subId, { trial_end: target, proration_behavior: "none", metadata: { inviteRenewals } }, { idempotencyKey: key });
}

/**
 * Decides one invite (F2-I4/I5), from the profile-complete hook or the daily job:
 * - the invited account must have a verified e-mail, a complete profile and 3+ active days in its first 14 days; still
 *   short after 30 days → REJECTED "inactive"; a deleted invited account → REJECTED "deleted" (the row stays for the limit);
 * - inside one locked transaction: the monthly limit (rows of deleted invitees still count), the same-person check, then
 *   the grant (7 Pro days). A running grant, trial or checkout → DEFERRED and retried by the job when it ends. A paying
 *   subscriber (billing on) → the 7 days are added to the next renewal (Stripe trial_end push).
 */
export async function processReferral(refId: string, now = new Date(), deps: { stripe?: StripeSubs | null; settings?: AppSettings } = {}): Promise<string | null> {
  const s = deps.settings ?? (await appSettingsCached());
  const ref = await appDb().proReferral.findUnique({ where: { id: refId } });
  if (!ref || (ref.status !== "PENDING" && ref.status !== "DEFERRED")) return null;
  const invitee = await appDb().academyLearner.findUnique({ where: { id: ref.inviteeId }, select: { deletedAt: true, emailVerifiedAt: true, createdAt: true } });
  if (!invitee || invitee.deletedAt) {
    await appDb().proReferral.updateMany({ where: { id: ref.id, status: ref.status }, data: { status: "REJECTED", reason: "deleted" } });
    return "deleted";
  }
  if (ref.status === "PENDING") {
    const ok = !!invitee.emailVerifiedAt && (await loadProfile(ref.inviteeId)).percent >= 100 && (await inviteeActiveDays(ref.inviteeId, invitee.createdAt)) >= REFERRAL_ACTIVE_DAYS;
    if (!ok) {
      if (now.getTime() - invitee.createdAt.getTime() > REFERRAL_EXPIRE_DAYS * 86_400_000) {
        await appDb().proReferral.updateMany({ where: { id: ref.id, status: "PENDING" }, data: { status: "REJECTED", reason: "inactive" } });
        return "inactive";
      }
      return "waiting";
    }
  }
  const code = await appDb().proReferralCode.findUnique({ where: { accountId: ref.accountId } });
  const month = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
  const out = await grantTransaction(async (tx, at) => {
    const acc = await lockGrantAccount(tx, ref.accountId);
    const cur = await tx.proReferral.findUnique({ where: { id: ref.id } });
    if (!cur || (cur.status !== "PENDING" && cur.status !== "DEFERRED")) return null;
    const rewardedThisMonth = await tx.proReferral.count({ where: { accountId: ref.accountId, status: "REWARDED", rewardedAt: { gte: month } } });
    const d = referralDecision({ inviterSignals: readSignals(code?.signals), invitee: { ipHash: cur.ipHash, deviceHash: cur.deviceHash }, rewardedThisMonth });
    if (!d.ok) {
      await tx.proReferral.update({ where: { id: ref.id }, data: { status: d.reason === "monthly_limit" ? "DEFERRED" : "REJECTED", reason: d.reason } });
      return d.reason;
    }
    const conflict = grantConflict(acc, at);
    if (conflict === "subscription" && s.billingEnabled && acc?.stripeSubId) {
      await tx.proReferral.update({ where: { id: ref.id }, data: { status: "REWARDED", reason: "renewal", rewardedAt: at, days: REFERRAL_DAYS } });
      return "renewal";
    }
    if (conflict) {
      await tx.proReferral.update({ where: { id: ref.id }, data: { status: "DEFERRED", reason: conflict } });
      return "deferred";
    }
    await writeGrant(tx, { accountId: ref.accountId, origin: "INVITE", reason: "referral", grantedBy: "app:referral", invitationId: null, now: at, days: REFERRAL_DAYS });
    await tx.proReferral.update({ where: { id: ref.id }, data: { status: "REWARDED", reason: null, rewardedAt: at, days: REFERRAL_DAYS } });
    return "rewarded";
  });
  if (out === "renewal") {
    try {
      const acc = await appDb().academyLearner.findUnique({ where: { id: ref.accountId }, select: { stripeSubId: true } });
      const stripe = deps.stripe ?? null;
      if (!stripe || !acc?.stripeSubId) throw new Error("no stripe");
      await extendRenewal(stripe, acc.stripeSubId, REFERRAL_DAYS, refId);
    } catch {
      await appDb().proReferral.updateMany({ where: { id: ref.id, reason: "renewal" }, data: { status: "DEFERRED", reason: "stripe_error", rewardedAt: null, days: null } });
      return "deferred";
    }
  }
  return out;
}

/** The invited account completed its profile: decide its invite now (switch and billing on). */
export async function referralProfileComplete(inviteeId: string, now = new Date(), deps: { stripe?: StripeSubs | null } = {}) {
  if (!(await invitesOn())) return null;
  const ref = await appDb().proReferral.findUnique({ where: { inviteeId }, select: { id: true } });
  return ref ? processReferral(ref.id, now, deps) : null;
}

/** Daily job: pending invites (activity may arrive later) and deferred ones (a running grant may have ended). */
export async function processReferrals(now = new Date(), deps: { stripe?: StripeSubs | null; settings?: AppSettings } = {}) {
  const rows = await appDb().proReferral.findMany({ where: { status: { in: ["PENDING", "DEFERRED"] } }, orderBy: { createdAt: "asc" }, take: 500, select: { id: true } });
  const out: Record<string, number> = {};
  for (const r of rows) {
    const k = (await processReferral(r.id, now, deps).catch(() => "error")) ?? "skipped";
    out[k] = (out[k] ?? 0) + 1;
  }
  return out;
}

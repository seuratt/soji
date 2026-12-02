import { createHmac, randomInt } from "node:crypto";
import { headers } from "next/headers";
import { appDb } from "@/lib/app/db";
import type { AppSettings } from "@/lib/app/settings";
import { loadProfile } from "@/lib/app/profile-load";
import { grantConflict, grantTransaction, lockGrantAccount, writeGrant } from "@/lib/app/pro-grant";
import { gamificationOn } from "./gate";
import { addDays, dayIn, emptyDay, isActiveDay, pausedDays, readPauses, weekOf, type Day, type DayRow } from "./engine";
import { appSettingsCached, ensureState, goalFn } from "./service";
import {
  aggregatePeers,
  closeStandings,
  isReferralCode,
  LEAGUE_SIZE,
  LEAGUE_ZONE,
  leagueWeek,
  leagueXp,
  liveOrder,
  nextTier,
  PEER_DAYS,
  PEER_K,
  peerGroupKey,
  pseudonymFor,
  readSignals,
  REFERRAL_DAYS,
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
export type LeagueView = { joined: false } | { joined: true; week: Day; tier: number; members: LeagueRow[]; pending: boolean; meRank: number | null; meXp: number };

/** Progresso › Liga: the person's league this week (only pseudonyms; hidden people are left out of the view). */
export async function leagueView(accountId: string, now = new Date()): Promise<LeagueView> {
  const st = await appDb().proGameState.findUnique({ where: { accountId }, select: { leagueOn: true, leagueTier: true } });
  if (!st?.leagueOn) return { joined: false };
  const week = leagueWeek(now);
  const mine = await appDb().proLeagueMember.findUnique({ where: { accountId_week: { accountId, week } } });
  if (!mine) return { joined: true, week, tier: st.leagueTier, members: [], pending: true, meRank: null, meXp: 0 };
  const members = await appDb().proLeagueMember.findMany({ where: { leagueId: mine.leagueId }, take: LEAGUE_SIZE + 5 });
  const ids = members.map((m) => m.accountId);
  const [states, rows] = await Promise.all([
    appDb().proGameState.findMany({ where: { accountId: { in: ids } }, select: { accountId: true, hidden: true, pauses: true } }),
    appDb().proGameDaily.findMany({ where: { accountId: { in: ids }, day: { gte: week, lte: addDays(week, 6) } }, select: { accountId: true, day: true, qualityXp: true } }),
  ]);
  const byId = new Map(states.map((s) => [s.accountId, s]));
  const visible = members.filter((m) => m.accountId === accountId || !byId.get(m.accountId)?.hidden);
  const ordered = liveOrder(
    visible.map((m) => {
      const s = byId.get(m.accountId);
      const paused = !!s && readPauses(s.pauses).some((p) => p.to == null);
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
    members: ordered.map((m) => ({ pseudonym: m.pseudonym, avatar: m.avatar, xp: m.xp, rank: m.rank, paused: m.paused, me: m.me })),
  };
}

/** Places a member in a league of this week and tier: the first one with room, else a new one (fill-first, ≤ 30). */
async function placeMember(accountId: string, tier: number, week: Day) {
  const exists = await appDb().proLeagueMember.findUnique({ where: { accountId_week: { accountId, week } }, select: { id: true } });
  if (exists) return;
  const leagues = await appDb().proLeague.findMany({ where: { week, tier, closedAt: null }, orderBy: { createdAt: "asc" }, select: { id: true } });
  let target: string | null = null;
  for (const l of leagues) {
    if ((await appDb().proLeagueMember.count({ where: { leagueId: l.id } })) < LEAGUE_SIZE) {
      target = l.id;
      break;
    }
  }
  if (!target) target = (await appDb().proLeague.create({ data: { week, tier } })).id;
  const p = pseudonymFor(accountId, week);
  await appDb().proLeagueMember.createMany({ data: [{ leagueId: target, accountId, week, pseudonym: p.pseudonym, avatar: p.avatar }], skipDuplicates: true });
}

/** "Entrar" (opt-in): the person is placed in a league of this week right away. */
export async function joinLeague(account: Account, now = new Date()) {
  const st = await ensureState(account.id, dayIn(tzOf(account), now), []);
  await appDb().proGameState.update({ where: { accountId: account.id }, data: { leagueOn: true } });
  await placeMember(account.id, st.leagueTier, leagueWeek(now));
}

/** "Sair": out of this week's league at once; nothing about the person stays visible to others. */
export async function leaveLeague(account: Account, now = new Date()) {
  await appDb().proGameState.updateMany({ where: { accountId: account.id }, data: { leagueOn: false } });
  await appDb().proLeagueMember.deleteMany({ where: { accountId: account.id, week: leagueWeek(now) } });
}

/**
 * Weekly job (Monday, Europe/Lisbon): closes last week's leagues (XP, rank and outcome frozen; later undo or deletion
 * never changes them), moves tiers, then places everyone who opted in (and is not hidden) in this week's leagues.
 * A member paused for 4+ full days of the week keeps their place and tier without competing. Idempotent.
 */
export async function runLeagueWeek(now = new Date()) {
  const week = leagueWeek(now);
  const last = addDays(week, -7);
  let closed = 0;
  const open = await appDb().proLeague.findMany({ where: { week: { lte: last }, closedAt: null } });
  for (const league of open) {
    const members = await appDb().proLeagueMember.findMany({ where: { leagueId: league.id } });
    const ids = members.map((m) => m.accountId);
    const [states, rows, accounts] = await Promise.all([
      appDb().proGameState.findMany({ where: { accountId: { in: ids } }, select: { accountId: true, hidden: true, pauses: true } }),
      appDb().proGameDaily.findMany({ where: { accountId: { in: ids }, day: { gte: league.week, lte: addDays(league.week, 6) } }, select: { accountId: true, day: true, qualityXp: true } }),
      appDb().academyLearner.findMany({ where: { id: { in: ids } }, select: { id: true, timezone: true } }),
    ]);
    const tz = new Map(accounts.map((a) => [a.id, a.timezone || LEAGUE_ZONE]));
    const byId = new Map(states.map((s) => [s.accountId, s]));
    const standings = closeStandings(
      members.map((m) => {
        const s = byId.get(m.accountId);
        const pausedCount = s ? pausedDays(readPauses(s.pauses), tz.get(m.accountId) ?? LEAGUE_ZONE, league.week, addDays(league.week, 6), now).size : 0;
        return { id: m.id, xp: leagueXp(rows.filter((r) => r.accountId === m.accountId), league.week), paused: !!s?.hidden || pausedCount >= 4 };
      }),
      league.tier,
    );
    const claim = await appDb().proLeague.updateMany({ where: { id: league.id, closedAt: null }, data: { closedAt: now } });
    if (!claim.count) continue;
    for (const s of standings) {
      const m = members.find((x) => x.id === s.id)!;
      await appDb().proLeagueMember.update({ where: { id: s.id }, data: { xp: s.xp, rank: s.rank, outcome: s.outcome } });
      await appDb().proGameState.updateMany({ where: { accountId: m.accountId }, data: { leagueTier: nextTier(league.tier, s.outcome) } });
    }
    closed++;
  }
  // This week: everyone who opted in, by tier, in a stable shuffled order (hash of id + week), 30 per league.
  const opted = await appDb().proGameState.findMany({ where: { leagueOn: true, hidden: false }, select: { accountId: true, leagueTier: true } });
  // Only the people not placed yet this week (every later call of the hourly job is cheap).
  const already = new Set((await appDb().proLeagueMember.findMany({ where: { week }, select: { accountId: true } })).map((m) => m.accountId));
  const people = opted.filter((p) => !already.has(p.accountId));
  let placed = 0;
  for (const p of people.sort((a, b) => a.leagueTier - b.leagueTier || pseudonymFor(a.accountId, week).pseudonym.localeCompare(pseudonymFor(b.accountId, week).pseudonym))) {
    await placeMember(p.accountId, p.leagueTier, week);
    placed++;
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

export type PeerView = { people: number; appsPerWeek: number; interviewEvery: number | null } | null;

/** One snapshot row for the person's group, only with k ≥ 20; never computed in the request. */
export async function peerView(accountId: string): Promise<PeerView> {
  if (!(await peersOn())) return null;
  const p = await appDb().proProfile.findUnique({ where: { accountId }, select: { profession: true, professionEsco: true, seniority: true, workTypeMain: true, targetRoles: true } });
  const key = p ? peerGroupKey(p) : null;
  if (!key) return null;
  const row = await appDb().proPeerStat.findUnique({ where: { groupKey: key } });
  if (!row || row.people < PEER_K) return null;
  return { people: row.people, appsPerWeek: row.appsPerWeek10 / 10, interviewEvery: row.interviewEvery };
}

/**
 * Weekly job: per-person counts of the last 90 days (applications and interviews, from the application history), grouped
 * and reduced to groups of at least 20 distinct people; the snapshot is replaced. Runs only with the switch on.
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
  const ids = [...counts.keys()];
  const profiles = new Map<string, string>();
  for (let i = 0; i < ids.length; i += 1000) {
    for (const p of await appDb().proProfile.findMany({ where: { accountId: { in: ids.slice(i, i + 1000) } }, select: { accountId: true, profession: true, professionEsco: true, seniority: true, workTypeMain: true, targetRoles: true } })) {
      const k = peerGroupKey(p);
      if (k) profiles.set(p.accountId, k);
    }
  }
  const stats = aggregatePeers(ids.filter((id) => profiles.has(id)).map((id) => ({ key: profiles.get(id)!, apps: counts.get(id)!.apps.size, interviews: counts.get(id)!.interviews.size })));
  for (const s of stats) await appDb().proPeerStat.upsert({ where: { groupKey: s.groupKey }, create: { ...s, computedAt: now }, update: { ...s, computedAt: now } });
  await appDb().proPeerStat.deleteMany({ where: { groupKey: { notIn: stats.length ? stats.map((s) => s.groupKey) : ["-"] } } });
  return { groups: stats.length, people: ids.length };
}

// ── Monday summary in the weekly e-mail ───────────────────────────────────────────────────────────────────────────

/**
 * Last week's summary for the weekly "For you" e-mail (no new e-mail). Only with the game on for the account (no request:
 * the switch and preview list are read from the settings), not hidden, and with the game started before last week ended.
 * The caller already respects the e-mail preference (`weeklyMatch`).
 */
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
  return weekSummary(rows.map((r) => ({ ...emptyDay(r.day), ...r })) as DayRow[], last, goal, isActiveDay);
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

export type InviteView = { code: string | null; pending: number; rewarded: number; rewardedThisMonth: number };

export async function inviteView(accountId: string, now = new Date()): Promise<InviteView | null> {
  if (!(await invitesOn())) return null;
  const month = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
  const [code, pending, rewarded, thisMonth] = await Promise.all([
    appDb().proReferralCode.findUnique({ where: { accountId }, select: { code: true } }),
    appDb().proReferral.count({ where: { accountId, status: "PENDING" } }),
    appDb().proReferral.count({ where: { accountId, status: "REWARDED" } }),
    appDb().proReferral.count({ where: { accountId, status: "REWARDED", rewardedAt: { gte: month } } }),
  ]);
  return { code: code?.code ?? null, pending, rewarded, rewardedThisMonth: thisMonth };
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

/** Sign-up with `?ref=`: the new account is linked to the inviter (PENDING), with hashed signals only. */
export async function recordReferralSignup(inviteeId: string, ref: unknown, signals: { ip: string | null; device: string | null }) {
  if (!isReferralCode(ref) || !(await invitesOn())) return;
  const code = await appDb().proReferralCode.findUnique({ where: { code: ref } });
  if (!code || code.accountId === inviteeId) return;
  await appDb().proReferral.createMany({ data: [{ accountId: code.accountId, inviteeId, ipHash: signalHash("ip", signals.ip), deviceHash: signalHash("device", signals.device), status: "PENDING" }], skipDuplicates: true });
}

/**
 * The invited account completed its profile: the inviter gets Pro days (7) unless it is the same person (IP or device
 * hash), the monthly limit (3) is reached, or a running plan or grant conflicts (DEFERRED, nothing granted). Once.
 */
export async function referralProfileComplete(inviteeId: string, now = new Date()) {
  if (!(await invitesOn())) return null;
  const ref = await appDb().proReferral.findUnique({ where: { inviteeId } });
  if (!ref || ref.status !== "PENDING") return null;
  if ((await loadProfile(inviteeId)).percent < 100) return null;
  const code = await appDb().proReferralCode.findUnique({ where: { accountId: ref.accountId } });
  const month = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
  const rewardedThisMonth = await appDb().proReferral.count({ where: { accountId: ref.accountId, status: "REWARDED", rewardedAt: { gte: month } } });
  const d = referralDecision({ inviterSignals: readSignals(code?.signals), invitee: { ipHash: ref.ipHash, deviceHash: ref.deviceHash }, rewardedThisMonth });
  if (!d.ok) {
    await appDb().proReferral.updateMany({ where: { id: ref.id, status: "PENDING" }, data: { status: "REJECTED", reason: d.reason } });
    return d.reason;
  }
  return grantTransaction(async (tx, at) => {
    const claim = await tx.proReferral.updateMany({ where: { id: ref.id, status: "PENDING" }, data: { status: "REWARDED", rewardedAt: at, days: REFERRAL_DAYS } });
    if (!claim.count) return null;
    const acc = await lockGrantAccount(tx, ref.accountId);
    const conflict = grantConflict(acc, at);
    if (conflict) {
      await tx.proReferral.update({ where: { id: ref.id }, data: { status: "DEFERRED", reason: conflict, rewardedAt: null, days: null } });
      return "deferred";
    }
    await writeGrant(tx, { accountId: ref.accountId, origin: "INVITE", reason: "referral", grantedBy: "app:referral", invitationId: null, now: at, days: REFERRAL_DAYS });
    return "rewarded";
  });
}

import { appDb } from "@/lib/app/db";
import { addDays, weekOf } from "./engine";
import { leagueWeek } from "./phase2";

/**
 * APP-554 · measurement for the admin (App › Overview), counts only, no personal data. M5: a fixed number of queries
 * (no per-account loop): confirmed applications per week (last 4 weeks), people active in their 4th week, active days,
 * freezes used, missions completed (daily chest) and weekly goals met. Days are the accounts' own days.
 */
export async function gamificationAdminStats(now = new Date()) {
  const today = now.toISOString().slice(0, 10);
  const since7 = addDays(today, -6);
  const weeks = [3, 2, 1, 0].map((n) => addDays(weekOf(today), -7 * n));
  const [people, hidden, byKind, applies, cohort] = await Promise.all([
    appDb().proGameState.count(),
    appDb().proGameState.count({ where: { hidden: true } }),
    appDb().proGameEvent.groupBy({ by: ["kind"], where: { kind: { in: ["chest", "freeze_used", "active_day"] }, day: { gte: since7 } }, _count: { _all: true } }),
    appDb().proGameEvent.findMany({ where: { kind: { in: ["apply", "goal_met"] }, day: { gte: weeks[0] } }, select: { kind: true, quality: true, day: true } }),
    appDb().proGameState.findMany({ where: { startedDay: { lte: addDays(today, -28) } }, select: { accountId: true, startedDay: true } }),
  ]);
  const count = (k: string) => byKind.find((x) => x.kind === k)?._count._all ?? 0;
  // Phase 2: leagues this week, comparison groups shown (k ≥ 20) and invites by status. Fixed number of queries.
  const [leagueMembers, leagues, peerGroups, referrals] = await Promise.all([
    appDb().proLeagueMember.count({ where: { week: leagueWeek(now) } }),
    appDb().proLeague.count({ where: { week: leagueWeek(now) } }),
    appDb().proPeerStat.count(),
    appDb().proReferral.groupBy({ by: ["status"], _count: { _all: true } }),
  ]);
  const confirmedPerWeek = weeks.map((w) => ({ week: w, n: applies.filter((a) => a.kind === "apply" && a.quality === 1 && weekOf(a.day) === w).length }));
  // Active in week 4: one query for every cohort member's active days, then grouped here.
  const days = cohort.length
    ? await appDb().proGameEvent.findMany({ where: { kind: "active_day", accountId: { in: cohort.map((c) => c.accountId) } }, select: { accountId: true, day: true } })
    : [];
  const start = new Map(cohort.map((c) => [c.accountId, c.startedDay!]));
  const active4 = new Set(days.filter((d) => { const s = start.get(d.accountId)!; return d.day >= addDays(s, 21) && d.day <= addDays(s, 27); }).map((d) => d.accountId)).size;
  return {
    people,
    hidden,
    missions7: count("chest"),
    freezes7: count("freeze_used"),
    activeDays7: count("active_day"),
    goalsMet4w: applies.filter((a) => a.kind === "goal_met").length,
    confirmedPerWeek,
    week4: { cohort: cohort.length, active: active4 },
    leagues: { members: leagueMembers, leagues },
    peerGroups,
    referrals: Object.fromEntries(referrals.map((r) => [r.status, r._count._all])) as Record<string, number>,
  };
}

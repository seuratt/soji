import { appDb } from "@/lib/app/db";
import { addDays, weekOf } from "./engine";

/**
 * APP-554 · measurement for the admin (App › Overview): confirmed applications per week (last 4 weeks, everyone, so it
 * can be compared with/without the preview cohort), people active in their 4th week, streak lengths, freezes used and
 * missions completed. Counts only, no personal data. Days are UTC here (aggregate, close enough for trends).
 */
export async function gamificationAdminStats(now = new Date()) {
  const today = now.toISOString().slice(0, 10);
  const since7 = addDays(today, -6);
  const weeks = [3, 2, 1, 0].map((n) => addDays(weekOf(today), -7 * n));
  const [states, missions, freezes, goals, confirmed] = await Promise.all([
    appDb().proGameState.findMany({ select: { accountId: true, startedDay: true, bestStreak: true, hidden: true } }),
    appDb().proGameEvent.count({ where: { kind: "missions", day: { gte: since7 } } }),
    appDb().proGameEvent.count({ where: { kind: "freeze_used", day: { gte: since7 } } }),
    appDb().proGameEvent.count({ where: { kind: "goal_met", day: { gte: weeks[0] } } }),
    appDb().proApplication.findMany({
      where: { applyAskedAt: { gte: new Date(`${weeks[0]}T00:00:00Z`) }, applyLaterAt: null, status: { not: "SAVED" } },
      select: { applyAskedAt: true },
    }),
  ]);
  const perWeek = weeks.map((w) => ({ week: w, n: confirmed.filter((a) => a.applyAskedAt && weekOf(a.applyAskedAt.toISOString().slice(0, 10)) === w).length }));
  // Active in week 4: started 28+ days ago and active on some day 21–27 after starting.
  const cohort = states.filter((s) => s.startedDay && s.startedDay <= addDays(today, -28));
  let active4 = 0;
  for (const s of cohort) {
    const from = addDays(s.startedDay!, 21);
    const to = addDays(s.startedDay!, 27);
    if (await appDb().proGameEvent.count({ where: { accountId: s.accountId, kind: "active_day", day: { gte: from, lte: to } } })) active4++;
  }
  const streaks = states.map((s) => s.bestStreak).sort((a, b) => a - b);
  return {
    people: states.length,
    hidden: states.filter((s) => s.hidden).length,
    missions7: missions,
    freezes7: freezes,
    goalsMet4w: goals,
    confirmedPerWeek: perWeek,
    week4: { cohort: cohort.length, active: active4 },
    bestStreakMedian: streaks.length ? streaks[Math.floor(streaks.length / 2)]! : 0,
  };
}

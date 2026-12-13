import { appDb } from "./db";
import { quotaWeek } from "./cv-ai/core";

/**
 * Free plan · applications a week (Pedro 2026-12-13, end-to-end test): up to 10 jobs marked as applied per week (the Lisbon
 * Monday of the AI quota). Pro has no limit. Saving a job is not applying; only the move to "Candidatei-me" counts, and a
 * job already marked applied never counts twice.
 */
export const FREE_APPLIED_WEEK = 10;

export type AppliedWeek = { used: number; limit: number; left: number };

/** Pure: how many of these dates fall in the current quota week. */
export function appliedThisWeek(dates: (Date | null)[], now: Date, limit = FREE_APPLIED_WEEK): AppliedWeek {
  const week = quotaWeek(now);
  const used = dates.filter((d): d is Date => !!d && quotaWeek(d) === week).length;
  return { used, limit, left: Math.max(0, limit - used) };
}

export async function appliedWeek(accountId: string, now = new Date()): Promise<AppliedWeek> {
  // A quota week is at most 7 days old: 8 days back covers it in any time zone, then the exact week is checked in code.
  const since = new Date(now.getTime() - 8 * 86_400_000);
  const rows = await appDb().proApplication.findMany({ where: { accountId, appliedAt: { gte: since } }, select: { appliedAt: true } });
  return appliedThisWeek(rows.map((r) => r.appliedAt), now);
}

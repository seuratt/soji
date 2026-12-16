import { appDb } from "./db";
import { quotaWeek } from "./cv-ai/core";
import { detailAllowance } from "@/lib/pro/onda-b";

/**
 * Onda B · the free plan opens a limited number of different job details a week in the App (Pedro 2026-12-13: 15, set in
 * the admin). The week is the Lisbon Monday of the AI quota. Opening the same job again in the same week costs nothing. The
 * public site is never limited, and applying on the company site stays free (the panel keeps the apply link).
 */
export type DetailGate = { allowed: boolean; used: number; limit: number; left: number };

export async function detailUsage(accountId: string, limit: number, now = new Date()): Promise<DetailGate> {
  const used = await appDb().jobDetailView.count({ where: { accountId, week: quotaWeek(now) } });
  const a = detailAllowance(used, limit);
  return { allowed: !a.reached, used: a.used, limit, left: a.left };
}

/** Records this job as opened this week when there is room; refuses (records nothing) when the limit is reached. */
/**
 * SPEC_WIZARD_CV_PRIMEIRO (Pedro 16/12): the 3 jobs of the CV-first wizard's result do not count toward the week. They are
 * stored with this week marker (never a real Monday), so the weekly count never sees them and they always open.
 */
export const GIFT_WEEK = "cv-first";

export async function giftJobDetails(accountId: string, jobRefs: string[]): Promise<void> {
  for (const jobRef of [...new Set(jobRefs)].slice(0, 3)) await appDb().jobDetailView.create({ data: { accountId, week: GIFT_WEEK, jobRef } }).catch(() => undefined);
}

export async function openJobDetail(accountId: string, jobRef: string, limit: number, now = new Date()): Promise<DetailGate> {
  const week = quotaWeek(now);
  const db = appDb();
  const gift = await db.jobDetailView.findUnique({ where: { accountId_week_jobRef: { accountId, week: GIFT_WEEK, jobRef } }, select: { id: true } });
  if (gift) return { allowed: true, ...left(await db.jobDetailView.count({ where: { accountId, week } }), limit) };
  const seen = await db.jobDetailView.findUnique({ where: { accountId_week_jobRef: { accountId, week, jobRef } }, select: { id: true } });
  const used = await db.jobDetailView.count({ where: { accountId, week } });
  if (seen) return { allowed: true, ...left(used, limit) };
  if (used >= limit) return { allowed: false, ...left(used, limit) };
  // Two tabs opening the same job at once: the unique key keeps one row; the other insert is ignored.
  await db.jobDetailView.create({ data: { accountId, week, jobRef } }).catch(() => undefined);
  return { allowed: true, ...left(used + 1, limit) };
}

const left = (used: number, limit: number) => ({ used, limit, left: Math.max(0, limit - used) });

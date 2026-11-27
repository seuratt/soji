import { appDb } from "@/lib/app/db";
import { FREE_CV_CHECKS_PER_MONTH, monthKey } from "@/lib/app/entitlements";

/**
 * Free-plan CV check quota (APP-529 QA I2): a check takes its slot atomically BEFORE it runs, so two requests at the
 * same time (two tabs, a forged call) can never pass the monthly limit. A conditional UPDATE does it in one statement:
 * "add one where this month's count is still below the limit" (or "start the month at one" when the stored month is
 * another one). A slot is given back only when the check did not run (unreadable file, no file): a check that
 * produced a result always counts.
 */
export async function reserveCvCheck(accountId: string, now = new Date(), limit = FREE_CV_CHECKS_PER_MONTH): Promise<{ ok: true; used: number } | { ok: false }> {
  const month = monthKey(now);
  const db = appDb();
  // Three tries cover the race at the start of a month (another request moved the month between our two statements).
  for (let i = 0; i < 3; i++) {
    const same = await db.academyLearner.updateMany({ where: { id: accountId, cvChecksMonth: month, cvChecksUsed: { lt: limit } }, data: { cvChecksUsed: { increment: 1 } } });
    if (same.count === 1) break;
    const fresh = await db.academyLearner.updateMany({
      where: { id: accountId, OR: [{ cvChecksMonth: null }, { cvChecksMonth: { not: month } }] },
      data: { cvChecksMonth: month, cvChecksUsed: 1 },
    });
    if (fresh.count === 1) break;
    // Same month and already at the limit: nothing left.
    const row = await db.academyLearner.findUnique({ where: { id: accountId }, select: { cvChecksMonth: true, cvChecksUsed: true } });
    if (!row) return { ok: false };
    if (row.cvChecksMonth === month && row.cvChecksUsed >= limit) return { ok: false };
    if (i === 2) return { ok: false };
  }
  const row = await db.academyLearner.findUnique({ where: { id: accountId }, select: { cvChecksUsed: true } });
  return { ok: true, used: row?.cvChecksUsed ?? limit };
}

/** Gives back a slot taken by `reserveCvCheck` when the check did not run. Never goes below zero or into another month. */
export async function releaseCvCheck(accountId: string, now = new Date()): Promise<void> {
  await appDb().academyLearner.updateMany({ where: { id: accountId, cvChecksMonth: monthKey(now), cvChecksUsed: { gt: 0 } }, data: { cvChecksUsed: { decrement: 1 } } });
}

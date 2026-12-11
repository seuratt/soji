import type { Prisma } from "@prisma/client";
import { appDb } from "@/lib/app/db";
import { JOB_PREP_COUNTED } from "@/lib/app/job-prep/core";
import { COUNTED as CV_AI_COUNTED } from "@/lib/app/cv-ai/core";

/**
 * APP-559 · ONE weekly pool for every AI kind (Pedro A9): CV + message for a role, message only, cover letter, CV review,
 * translation and "create my CV" each use 1. Pro: 10 a week (Lisbon Monday); the free week: 1 in total (A8); free plan: none.
 * FAILED never counts. Gamification credits (ProCredit JOB_PREP) add to the pool. The counts are derived from the rows of
 * both queues, so there is nothing to migrate: this week's CV AI requests simply start counting against the same 10.
 * A CV AI request paid with a CV_REVIEW pack credit is outside the pool (it was bought on top of it).
 */
type PoolDb = Pick<Prisma.TransactionClient, "jobPrep" | "aiCvRequest" | "proCredit">;

/** CV AI rows paid with a CV_REVIEW pack credit (ProCredit qty -1, ref = the row): outside the weekly pool (M11). */
async function packPaidIds(accountId: string, db: PoolDb): Promise<string[]> {
  const spent = await db.proCredit.findMany({ where: { accountId, kind: "CV_REVIEW", qty: { lt: 0 }, ref: { not: null } }, select: { ref: true } });
  return spent.map((s) => s.ref!).filter(Boolean);
}

export async function aiPoolCounts(accountId: string, weekOf: Date, db: PoolDb = appDb()): Promise<{ week: number; trial: number }> {
  const packPaid = await packPaidIds(accountId, db);
  const notPack = packPaid.length ? { id: { notIn: packPaid } } : {};
  const [pw, pt, cw, ct] = await Promise.all([
    db.jobPrep.count({ where: { accountId, weekOf, status: { in: JOB_PREP_COUNTED }, freeRegen: false } }),
    db.jobPrep.count({ where: { accountId, status: { in: JOB_PREP_COUNTED }, freeRegen: false } }),
    db.aiCvRequest.count({ where: { accountId, weekOf, status: { in: CV_AI_COUNTED }, ...notPack } }),
    db.aiCvRequest.count({ where: { accountId, status: { in: CV_AI_COUNTED }, ...notPack } }),
  ]);
  return { week: pw + cw, trial: pt + ct };
}

/** Item ids (from either queue) that still count, with their week: a credit spent on a FAILED item comes back. */
export async function countedItemWeeks(ids: string[], db: PoolDb = appDb()): Promise<{ id: string; weekOf: Date }[]> {
  if (!ids.length) return [];
  const [a, b] = await Promise.all([
    db.jobPrep.findMany({ where: { id: { in: ids }, status: { in: JOB_PREP_COUNTED } }, select: { id: true, weekOf: true } }),
    db.aiCvRequest.findMany({ where: { id: { in: ids }, status: { in: CV_AI_COUNTED } }, select: { id: true, weekOf: true } }),
  ]);
  return [...a, ...b];
}

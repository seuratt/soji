import { appDb } from "@/lib/app/db";
import { prepKind } from "@/lib/app/job-prep/core";
import { recordAiUsage, type AiQueue, type AiUsageKind, type WorkerUsage } from "./cost";

/**
 * APP-556 fix round 1 · the worker's bookkeeping calls, independent of the item's state:
 * - usage is recorded on its own call (and first, by the result/fail routes) so a 409, a 410, a network error or a crash
 *   right after the model answered never loses what the provider billed (I2);
 * - the lease is extended before every model call (I5), so a slow item is never handed to a second runner.
 */
export async function recordWorkerUsage(queue: AiQueue, id: string, calls: WorkerUsage[], kindHint?: string, now = new Date()): Promise<{ recorded: number; status: number }> {
  if (!calls.length) return { recorded: 0, status: 200 };
  const row =
    queue === "JOB_PREP"
      ? await appDb().jobPrep.findUnique({ where: { id }, select: { accountId: true, kind: true, status: true, leaseUntil: true } })
      : await appDb().aiCvRequest.findUnique({ where: { id }, select: { accountId: true, kind: true, status: true, leaseUntil: true } });
  // Round 2 (R2-M2): unknown or closed items are refused; only an item currently leased to a runner can be charged.
  if (!row) return { recorded: 0, status: 404 };
  const leased = row.status === (queue === "JOB_PREP" ? "RUNNING" : "CLAIMED") && !!row.leaseUntil && row.leaseUntil >= now;
  if (!leased) return { recorded: 0, status: 409 };
  const fromRow: AiUsageKind = queue === "JOB_PREP" ? (prepKind(row.kind) === "FULL" ? "JOB_PREP" : (prepKind(row.kind) as AiUsageKind)) : (row.kind as AiUsageKind);
  void kindHint; // the row decides the kind; the worker's hint is no longer trusted
  const r = await recordAiUsage({ kind: fromRow, queue, itemId: id.slice(0, 191), learnerId: row.accountId }, calls, now);
  return { recorded: r.recorded, status: 200 };
}

export const LEASE_EXTEND_MS = 30 * 60_000;

/**
 * Extends a lease that is still held (not expired) by 30 minutes. 409 when it is gone or already expired: another runner
 * may have it, so the caller must stop (round 2: any non-200 answer stops the worker).
 */
export async function extendLease(queue: AiQueue, id: string, now = new Date(), ms = LEASE_EXTEND_MS): Promise<{ ok: boolean; status: number }> {
  const until = new Date(now.getTime() + ms);
  const n =
    queue === "JOB_PREP"
      ? await appDb().jobPrep.updateMany({ where: { id, status: "RUNNING", leaseUntil: { gte: now } }, data: { leaseUntil: until } })
      : await appDb().aiCvRequest.updateMany({ where: { id, status: "CLAIMED", leaseUntil: { gte: now } }, data: { leaseUntil: until } });
  return n.count ? { ok: true, status: 200 } : { ok: false, status: 409 };
}

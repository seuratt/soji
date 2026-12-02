import { appDb } from "@/lib/app/db";
import { prepKind } from "@/lib/app/job-prep/core";
import { AI_USAGE_KINDS, recordAiUsage, type AiQueue, type AiUsageKind, type WorkerUsage } from "./cost";

/**
 * APP-556 fix round 1 · the worker's bookkeeping calls, independent of the item's state:
 * - usage is recorded on its own call (and first, by the result/fail routes) so a 409, a 410, a network error or a crash
 *   right after the model answered never loses what the provider billed (I2);
 * - the lease is extended before every model call (I5), so a slow item is never handed to a second runner.
 */
export async function recordWorkerUsage(queue: AiQueue, id: string, calls: WorkerUsage[], kindHint?: string, now = new Date()) {
  if (!calls.length) return { recorded: 0 };
  const row =
    queue === "JOB_PREP"
      ? await appDb().jobPrep.findUnique({ where: { id }, select: { accountId: true, kind: true } })
      : await appDb().aiCvRequest.findUnique({ where: { id }, select: { accountId: true, kind: true } });
  const fromRow: AiUsageKind | null = row ? (queue === "JOB_PREP" ? (prepKind(row.kind) === "FULL" ? "JOB_PREP" : (prepKind(row.kind) as AiUsageKind)) : (row.kind as AiUsageKind)) : null;
  const hint = (AI_USAGE_KINDS as readonly string[]).includes(String(kindHint)) ? (kindHint as AiUsageKind) : null;
  const kind = fromRow ?? hint ?? (queue === "JOB_PREP" ? "JOB_PREP" : "REVIEW");
  const r = await recordAiUsage({ kind, queue, itemId: id.slice(0, 191), learnerId: row?.accountId ?? null }, calls, now);
  return { recorded: r.recorded };
}

export const LEASE_EXTEND_MS = 30 * 60_000;

/** Extends a held lease by 30 minutes. 409 when the item is no longer leased (the worker must stop working on it). */
export async function extendLease(queue: AiQueue, id: string, now = new Date()): Promise<{ ok: boolean; status: number }> {
  const until = new Date(now.getTime() + LEASE_EXTEND_MS);
  const n =
    queue === "JOB_PREP"
      ? await appDb().jobPrep.updateMany({ where: { id, status: "RUNNING" }, data: { leaseUntil: until } })
      : await appDb().aiCvRequest.updateMany({ where: { id, status: "CLAIMED" }, data: { leaseUntil: until } });
  return n.count ? { ok: true, status: 200 } : { ok: false, status: 409 };
}

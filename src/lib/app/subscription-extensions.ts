import type { Prisma } from "@prisma/client";
import { appDb, stripeTransaction, usingAppPostgres } from "./db";

/**
 * APP-555 r3 · one place that moves a SOJI Pro subscription's renewal date (Stripe trial_end): the founder free month and the
 * invite days both go through here.
 *
 * The ledger (SubscriptionExtension) is the source of truth. The renewal date is always derived from it:
 *   target = end of the paid period (paidEnd) + the seconds of the active extensions of that period.
 * Every read → compute → write runs under a per-subscription lock (MySQL: the SubscriptionLock row, held until commit;
 * PostgreSQL: a transaction advisory lock), and after the write the subscription is read again and repaired if its end is not
 * the derived target. Two writers can no longer erase each other's days, and a retry always converges to the same date.
 */

export type ExtKind = "BONUS" | "INVITE";
export type ExtRow = { id: string; kind: string; ref: string; paidEnd: Date; seconds: number; appliedAt: Date; removedAt: Date | null };
type SubShape = { id: string; trial_end?: number | null; current_period_end?: number | null; cancel_at?: number | null; items?: { data?: { current_period_end?: number | null }[] } };
type UpdateParams = { trial_end: number; proration_behavior: "none"; metadata?: Record<string, string>; cancel_at?: number };
export type ExtStripe = {
  subscriptions: {
    retrieve: (id: string) => Promise<SubShape & Record<string, unknown>>;
    update: (id: string, p: UpdateParams, o?: { idempotencyKey?: string }) => Promise<unknown>;
  };
};
type Tx = Pick<Prisma.TransactionClient, "subscriptionExtension" | "$executeRaw" | "$queryRaw">;

/** The subscription's current end: the later of trial_end and the period end. */
export function currentEnd(sub: SubShape): number | null {
  const end = Math.max(sub.trial_end ?? 0, sub.items?.data?.[0]?.current_period_end ?? 0, sub.current_period_end ?? 0);
  return end > 0 ? end : null;
}

const secondsOf = (d: Date) => Math.floor(d.getTime() / 1000);
const SLACK = 60;

/**
 * The cycle the subscription is in: the latest paid end whose active extensions still reach the current end. When the current
 * end is past every extended cycle (a renewal happened), a new cycle starts at the current end with no extension yet.
 * A current end between paidEnd and paidEnd + extensions (a lost write) still belongs to that cycle and is repaired.
 */
export function cycleOf(end: number, rows: ExtRow[]): { paidEnd: number; active: ExtRow[] } {
  const active = rows.filter((r) => !r.removedAt);
  const ends = [...new Set(active.map((r) => secondsOf(r.paidEnd)))].sort((a, b) => b - a);
  for (const p of ends) {
    const inCycle = active.filter((r) => secondsOf(r.paidEnd) === p);
    const total = inCycle.reduce((n, r) => n + r.seconds, 0);
    if (end >= p - SLACK && end <= p + total + SLACK) return { paidEnd: p, active: inCycle.sort((a, b) => a.appliedAt.getTime() - b.appliedAt.getTime() || a.id.localeCompare(b.id)) };
  }
  return { paidEnd: end, active: [] };
}

/** The derived renewal date of a cycle. */
export const targetOf = (c: { paidEnd: number; active: { seconds: number }[] }) => c.paidEnd + c.active.reduce((n, r) => n + r.seconds, 0);

/** The pieces of a cycle in order (paid period, then each extension as it was applied), for labels and MRR. */
export function segmentsOf(c: { paidEnd: number; active: ExtRow[] }) {
  let at = c.paidEnd;
  return c.active.map((r) => {
    const seg = { kind: r.kind as ExtKind, from: at, to: at + r.seconds };
    at += r.seconds;
    return seg;
  });
}

/** Runs `fn` with the subscription locked (in the App transaction of a Stripe webhook when there is one). */
export async function withSubscriptionLock<T>(subscriptionId: string, fn: (tx: Tx) => Promise<T>): Promise<T> {
  const lock = async (tx: Tx) => {
    if (usingAppPostgres()) {
      await tx.$queryRaw`SELECT 1 AS locked FROM pg_advisory_xact_lock(hashtext(${`soji_sub_${subscriptionId}`}))`;
    } else {
      await tx.$executeRaw`INSERT INTO SubscriptionLock (subscriptionId, updatedAt) VALUES (${subscriptionId}, NOW(3)) ON DUPLICATE KEY UPDATE updatedAt = NOW(3)`;
    }
    return fn(tx);
  };
  const current = stripeTransaction();
  if (current) return lock(current as unknown as Tx);
  return appDb().$transaction((tx) => lock(tx as unknown as Tx), { isolationLevel: "ReadCommitted", timeout: 60_000 });
}

/** Writes `target` if Stripe does not already show it, then reads again and repairs once if another write slipped in. */
async function writeTarget(stripe: ExtStripe, subId: string, target: number, key: string, extra: Omit<UpdateParams, "trial_end" | "proration_behavior"> = {}) {
  const before = await stripe.subscriptions.retrieve(subId);
  if (currentEnd(before) !== target || Object.keys(extra).length) {
    await stripe.subscriptions.update(subId, { trial_end: target, proration_behavior: "none", ...extra }, { idempotencyKey: key });
  }
  const after = await stripe.subscriptions.retrieve(subId);
  if (currentEnd(after) !== target) {
    await stripe.subscriptions.update(subId, { trial_end: target, proration_behavior: "none" }, { idempotencyKey: `soji-ext-repair-${subId}-${target}` });
  }
  return target;
}

export type AddResult = { state: "applied" | "already"; target: number; paidEnd: number; seconds: number };

/**
 * Adds one extension (idempotent by kind + ref): under the lock, reads the subscription, finds its cycle, records the extension
 * (its length may depend on where it starts, e.g. one calendar month) and writes the derived date. Already recorded → only
 * checks and repairs the date. A failed Stripe call rolls the ledger row back.
 */
export async function addExtension(
  stripe: ExtStripe,
  sub: { id: string; accountId: string },
  ext: { kind: ExtKind; ref: string; seconds: (start: number) => number; metadata?: Record<string, string>; key: (target: number) => string },
): Promise<AddResult> {
  return withSubscriptionLock(sub.id, async (tx) => {
    const rows = (await tx.subscriptionExtension.findMany({ where: { subscriptionId: sub.id } })) as ExtRow[];
    const live = await stripe.subscriptions.retrieve(sub.id);
    const end = currentEnd(live);
    if (!end) throw new Error("subscription without an end");
    const known = rows.find((r) => r.kind === ext.kind && r.ref === ext.ref);
    if (known && !known.removedAt) {
      const c = cycleOf(end, rows);
      const target = c.active.some((r) => r.id === known.id) ? targetOf(c) : end;
      if (c.active.some((r) => r.id === known.id)) await writeTarget(stripe, sub.id, target, `soji-ext-repair-${sub.id}-${target}`);
      return { state: "already" as const, target, paidEnd: secondsOf(known.paidEnd), seconds: known.seconds };
    }
    if (known) throw new Error("extension was removed");
    const c = cycleOf(end, rows);
    const start = targetOf(c);
    const seconds = ext.seconds(start);
    await tx.subscriptionExtension.create({ data: { subscriptionId: sub.id, accountId: sub.accountId, kind: ext.kind, ref: ext.ref, paidEnd: new Date(c.paidEnd * 1000), seconds } });
    const target = start + seconds;
    await writeTarget(stripe, sub.id, target, ext.key(target), ext.metadata ? { metadata: ext.metadata } : {});
    return { state: "applied" as const, target, paidEnd: c.paidEnd, seconds };
  });
}

/**
 * Removes one extension (the founder free month on a month-1 cancel or refund): only its seconds come off, the others of the
 * cycle stay. A scheduled cancel_at follows the new date. Already removed → checks and repairs the date.
 */
export async function removeExtension(
  stripe: ExtStripe,
  subId: string,
  ext: { kind: ExtKind; ref: string; metadata?: Record<string, string>; key: (target: number) => string },
): Promise<{ state: "removed" | "already" | "none"; target: number | null }> {
  return withSubscriptionLock(subId, async (tx) => {
    const rows = (await tx.subscriptionExtension.findMany({ where: { subscriptionId: subId } })) as ExtRow[];
    const row = rows.find((r) => r.kind === ext.kind && r.ref === ext.ref);
    if (!row) return { state: "none" as const, target: null };
    const live = await stripe.subscriptions.retrieve(subId);
    const end = currentEnd(live);
    if (!end) throw new Error("subscription without an end");
    const c = cycleOf(end, rows.map((r) => (r.id === row.id ? { ...r, removedAt: null } : r)));
    const inCycle = c.active.some((r) => r.id === row.id);
    const rest = { paidEnd: c.paidEnd, active: c.active.filter((r) => r.id !== row.id) };
    const target = inCycle ? targetOf(rest) : end;
    if (row.removedAt) {
      if (inCycle) await writeTarget(stripe, subId, target, `soji-ext-repair-${subId}-${target}`);
      return { state: "already" as const, target };
    }
    await tx.subscriptionExtension.update({ where: { id: row.id }, data: { removedAt: new Date() } });
    if (!inCycle) return { state: "removed" as const, target: null };
    const cancelAt = live.cancel_at && live.cancel_at > target ? { cancel_at: target } : {};
    await writeTarget(stripe, subId, target, ext.key(target), { ...(ext.metadata ? { metadata: ext.metadata } : {}), ...cancelAt });
    return { state: "removed" as const, target };
  });
}

/** Ledger rows per account (for labels and MRR). */
export async function extensionsFor(accountIds: string[]) {
  if (!accountIds.length) return new Map<string, ExtRow[]>();
  const rows = (await appDb().subscriptionExtension.findMany({ where: { accountId: { in: accountIds } } })) as (ExtRow & { accountId: string })[];
  const out = new Map<string, ExtRow[]>();
  for (const r of rows) out.set(r.accountId, [...(out.get(r.accountId) ?? []), r]);
  return out;
}

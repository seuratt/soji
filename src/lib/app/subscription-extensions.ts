import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { appDb, usingAppPostgres } from "./db";

/**
 * APP-555 r3 · one place that moves a SOJI Pro subscription's renewal date (Stripe trial_end): the founder free month and the
 * invite days both go through here.
 *
 * The ledger (SubscriptionExtension) is the source of truth. The renewal date is always derived from it:
 *   target = end of the paid period (paidEnd) + the seconds of the extensions of that period (PENDING and APPLIED).
 *
 * Two phases (round 2, CVM2-I1):
 *   1. Under a per-subscription lock, DB only: the extension row is written as PENDING (stable id) and committed on its own,
 *      outside any webhook transaction. The lock is never held during a Stripe call (CVM2-M3).
 *   2. Stripe is called with an idempotency key derived from that row id, the row is marked APPLIED, then the subscription is
 *      read back and repaired if its end is not the derived date (another writer may have landed in between).
 * A failure after Stripe accepted the write leaves the row PENDING: the retry finds it, reuses the same key, Stripe replays,
 * and nothing is added twice. A scheduled cancel (cancel_at at the period end) moves with the date (CVM2-I2): earned invite days
 * are honoured, and removing the free month moves it back by that month only.
 */

export type ExtKind = "BONUS" | "INVITE";
export type ExtRow = { id: string; kind: string; ref: string; paidEnd: Date; seconds: number; appliedAt: Date; removedAt: Date | null; status?: string };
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
 * The cycle the subscription is in: the latest paid end whose extensions still reach the current end. When the current end is
 * past every extended cycle (a renewal happened), a new cycle starts at the current end with no extension yet.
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

/** The pieces of a cycle in order (paid period, then each extension as it was recorded), for labels and MRR. */
export function segmentsOf(c: { paidEnd: number; active: ExtRow[] }) {
  let at = c.paidEnd;
  return c.active.map((r) => {
    const seg = { kind: r.kind as ExtKind, from: at, to: at + r.seconds };
    at += r.seconds;
    return seg;
  });
}

/**
 * The ledger's own committed transaction: never the Stripe-webhook transaction, so a recorded extension survives a rollback of
 * the webhook after Stripe accepted the write.
 */
async function ledgerDb() {
  if (usingAppPostgres()) return (await import("@/lib/supabase-db")).sdb() as unknown as typeof prisma;
  return prisma;
}

/** Runs DB-only work with the subscription locked (MySQL: SubscriptionLock row held until commit; PostgreSQL: xact lock). */
export async function withSubscriptionLock<T>(subscriptionId: string, fn: (tx: Tx) => Promise<T>): Promise<T> {
  const db = await ledgerDb();
  return db.$transaction(
    async (tx) => {
      if (usingAppPostgres()) {
        await tx.$queryRaw`SELECT 1 AS locked FROM pg_advisory_xact_lock(hashtext(${`soji_sub_${subscriptionId}`}))`;
      } else {
        await tx.$executeRaw`INSERT INTO SubscriptionLock (subscriptionId, updatedAt) VALUES (${subscriptionId}, NOW(3)) ON DUPLICATE KEY UPDATE updatedAt = NOW(3)`;
      }
      return fn(tx as unknown as Tx);
    },
    { isolationLevel: "ReadCommitted", timeout: 15_000 },
  );
}

/** The derived date for the cycle a row belongs to: its paid end + every not-removed extension of that paid end. */
async function derivedFor(subscriptionId: string, paidEnd: Date) {
  const db = await ledgerDb();
  const rows = await db.subscriptionExtension.findMany({ where: { subscriptionId, paidEnd, removedAt: null }, select: { seconds: true } });
  return secondsOf(paidEnd) + rows.reduce((n, r) => n + r.seconds, 0);
}

/** cancel_at at (or after) the current end follows the new date; an earlier explicit cancel date is left alone. */
const cancelFollows = (live: SubShape, target: number) => {
  const end = currentEnd(live) ?? 0;
  return live.cancel_at && live.cancel_at >= end - SLACK && live.cancel_at !== target ? { cancel_at: target } : {};
};

const isIdempotencyMismatch = (e: unknown) => {
  const x = e as { type?: string; code?: string; message?: string };
  return x?.type === "StripeIdempotencyError" || x?.code === "idempotency_key_in_use" || /idempotency/i.test(x?.message ?? "");
};

/**
 * Phase 2: writes the derived date with the row's key, then reads back and repairs (up to 3 passes) if another writer moved it.
 * A key already used with another body means the first request was executed: the read-back decides what is left to do.
 */
async function writeDerived(stripe: ExtStripe, subId: string, paidEnd: Date, key: string | null, metadata?: Record<string, string>) {
  let live = await stripe.subscriptions.retrieve(subId);
  let target = await derivedFor(subId, paidEnd);
  // key null: already confirmed (APPLIED), only verify and repair.
  if (key) {
    try {
      await stripe.subscriptions.update(subId, { trial_end: target, proration_behavior: "none", ...(metadata ? { metadata } : {}), ...cancelFollows(live, target) }, { idempotencyKey: key });
    } catch (e) {
      if (!isIdempotencyMismatch(e)) throw e;
    }
  }
  for (let pass = 0; pass < 3; pass++) {
    live = await stripe.subscriptions.retrieve(subId);
    target = await derivedFor(subId, paidEnd);
    if (currentEnd(live) === target) return target;
    await stripe.subscriptions.update(subId, { trial_end: target, proration_behavior: "none", ...cancelFollows(live, target) }, { idempotencyKey: `soji-ext-repair-${subId}-${target}-${pass}` });
  }
  return target;
}

export type AddResult = { state: "applied" | "already"; target: number; paidEnd: number; seconds: number };

/**
 * Adds one extension (idempotent by kind + ref). Phase 1 (locked, DB only): find the cycle from the subscription's end read just
 * before, and record the row as PENDING (its length may depend on where it starts, e.g. one calendar month). Phase 2: Stripe
 * with the key `soji-ext-<row id>`, mark APPLIED, verify and repair.
 */
export async function addExtension(
  stripe: ExtStripe,
  sub: { id: string; accountId: string },
  ext: { kind: ExtKind; ref: string; seconds: (start: number) => number; metadata?: Record<string, string> },
): Promise<AddResult> {
  const live = await stripe.subscriptions.retrieve(sub.id);
  const end = currentEnd(live);
  if (!end) throw new Error("subscription without an end");
  const rec = await withSubscriptionLock(sub.id, async (tx) => {
    const known = await tx.subscriptionExtension.findUnique({ where: { kind_ref: { kind: ext.kind, ref: ext.ref } } });
    if (known) return { row: known as ExtRow, fresh: false };
    const rows = (await tx.subscriptionExtension.findMany({ where: { subscriptionId: sub.id } })) as ExtRow[];
    const c = cycleOf(end, rows);
    const start = targetOf(c);
    const row = await tx.subscriptionExtension.create({
      data: { subscriptionId: sub.id, accountId: sub.accountId, kind: ext.kind, ref: ext.ref, paidEnd: new Date(c.paidEnd * 1000), seconds: ext.seconds(start), status: "PENDING" },
    });
    return { row: row as ExtRow, fresh: true };
  });
  const { row } = rec;
  if (row.removedAt) throw new Error("extension was removed");
  const db = await ledgerDb();
  // Same key and same body on every attempt (metadata included), so Stripe replays a request it already executed.
  const target = await writeDerived(stripe, sub.id, row.paidEnd, row.status === "APPLIED" ? null : `soji-ext-${row.id}`, ext.metadata);
  if (row.status !== "APPLIED") await db.subscriptionExtension.updateMany({ where: { id: row.id, status: "PENDING" }, data: { status: "APPLIED" } });
  return { state: rec.fresh || row.status === "PENDING" ? "applied" : "already", target, paidEnd: secondsOf(row.paidEnd), seconds: row.seconds };
}

/**
 * Removes one extension (the founder free month on a month-1 cancel or refund): phase 1 marks it removed (locked, DB only);
 * phase 2 writes the derived date with the key `soji-ext-remove-<row id>` (only its seconds come off; a cancel_at at the period
 * end moves back with it), then verifies and repairs. Already removed → only verify and repair.
 */
export async function removeExtension(
  stripe: ExtStripe,
  subId: string,
  ext: { kind: ExtKind; ref: string; metadata?: Record<string, string> },
): Promise<{ state: "removed" | "already" | "none"; target: number | null }> {
  const rec = await withSubscriptionLock(subId, async (tx) => {
    const row = await tx.subscriptionExtension.findUnique({ where: { kind_ref: { kind: ext.kind, ref: ext.ref } } });
    if (!row) return null;
    if (!row.removedAt) await tx.subscriptionExtension.update({ where: { id: row.id }, data: { removedAt: new Date() } });
    return { row: row as ExtRow, already: !!row.removedAt };
  });
  if (!rec) return { state: "none", target: null };
  const target = await writeDerived(stripe, subId, rec.row.paidEnd, `soji-ext-remove-${rec.row.id}`, ext.metadata);
  return { state: rec.already ? "already" : "removed", target };
}

/** Ledger rows per account (for labels and MRR). */
export async function extensionsFor(accountIds: string[]) {
  if (!accountIds.length) return new Map<string, ExtRow[]>();
  const rows = (await appDb().subscriptionExtension.findMany({ where: { accountId: { in: accountIds } } })) as (ExtRow & { accountId: string })[];
  const out = new Map<string, ExtRow[]>();
  for (const r of rows) out.set(r.accountId, [...(out.get(r.accountId) ?? []), r]);
  return out;
}

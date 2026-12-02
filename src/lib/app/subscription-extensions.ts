import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { appDb, usingAppPostgres } from "./db";

/**
 * APP-555 r3 · one place that moves a SOJI Pro subscription's renewal date (Stripe trial_end): the founder free month and the
 * invite days both go through here.
 *
 * The ledger (SubscriptionExtension) is the source of truth. The renewal date is always derived from it:
 *   target = end of the paid period (paidEnd) + the seconds of the live extensions of that period (PENDING and APPLIED).
 *
 * Two phases (round 2, CVM2-I1):
 *   1. Under a per-subscription lock, DB only: the row is written PENDING (stable id) in its own committed transaction.
 *   2. Stripe is called with the key `soji-ext-<row id>`, the row becomes APPLIED, the date is read back and repaired.
 *
 * Round 3:
 *   - The cycle is chosen from the ledger's stored paid ends (R3-I1): an end read while another writer is between its two phases
 *     (e.g. the free month being removed) still maps to the right cycle, so it can never bring a removed month back.
 *   - Hard guard (R3-I2): an addition never writes a date earlier than the subscription's current end (repairs go up only);
 *     a removal never goes below the cycle's paid end and only touches the current cycle. A PENDING row left from an earlier
 *     cycle is re-attached to the current one (its days come after the current paid end) and applied once.
 *   - A daily pass re-drives rows PENDING for more than an hour; rows that cannot be resolved become VOID (never counted).
 */

export type ExtKind = "BONUS" | "INVITE";
export type ExtStatus = "PENDING" | "APPLIED" | "VOID";
export type ExtRow = { id: string; kind: string; ref: string; paidEnd: Date; seconds: number; appliedAt: Date; removedAt: Date | null; status?: string; subscriptionId?: string; accountId?: string };
type SubShape = { id: string; status?: string; trial_end?: number | null; current_period_end?: number | null; cancel_at?: number | null; items?: { data?: { current_period_end?: number | null; current_period_start?: number | null }[] } };
type UpdateParams = { trial_end?: number; proration_behavior?: "none"; metadata?: Record<string, string>; cancel_at?: number };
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
/** Counts for the renewal date: not removed, not VOID (PENDING already counts, so in-flight writers agree). */
const live = (r: ExtRow) => !r.removedAt && r.status !== "VOID";
const byOrder = (a: ExtRow, b: ExtRow) => a.appliedAt.getTime() - b.appliedAt.getTime() || a.id.localeCompare(b.id);

/**
 * Settled cycle for labels (APPLIED rows only, filtered by the caller): the latest paid end whose extensions still reach the
 * current end; past every extended cycle (a renewal happened) a new cycle starts at the current end.
 */
export function cycleOf(end: number, rows: ExtRow[]): { paidEnd: number; active: ExtRow[] } {
  const active = rows.filter(live);
  const ends = [...new Set(active.map((r) => secondsOf(r.paidEnd)))].sort((a, b) => b - a);
  for (const p of ends) {
    const inCycle = active.filter((r) => secondsOf(r.paidEnd) === p);
    const total = inCycle.reduce((n, r) => n + r.seconds, 0);
    if (end >= p - SLACK && end <= p + total + SLACK) return { paidEnd: p, active: inCycle.sort(byOrder) };
  }
  return { paidEnd: end, active: [] };
}

/**
 * The cycle a write belongs to, from the ledger's stored paid ends (R3-I1). The end read from Stripe only tells whether a
 * renewal happened:
 *   - an end equal to a stored paid end → that cycle (nothing applied yet, or everything removed);
 *   - Stripe still shows our extension ("trialing" / trial_end ahead) → the latest stored paid end at or before the end, however
 *     far another writer has moved the date meanwhile;
 *   - otherwise the period was paid normally (renewal) → a new cycle starting at the current end.
 */
export function currentCycle(sub: SubShape, rows: ExtRow[], now = new Date()): { paidEnd: number; active: ExtRow[] } {
  const end = currentEnd(sub) ?? 0;
  const counted = rows.filter((r) => r.status !== "VOID");
  const ends = [...new Set(counted.map((r) => secondsOf(r.paidEnd)))].sort((a, b) => b - a);
  const nowS = Math.floor(now.getTime() / 1000);
  const extended = sub.status === "trialing" || (!!sub.trial_end && sub.trial_end > nowS);
  const exact = ends.find((p) => Math.abs(p - end) <= SLACK);
  const p = exact ?? (extended ? ends.find((x) => x <= end + SLACK) : undefined) ?? end;
  return { paidEnd: p, active: rows.filter((r) => live(r) && secondsOf(r.paidEnd) === p).sort(byOrder) };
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

/** The ledger's own committed transactions: never the Stripe-webhook transaction. */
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

const allRows = async (subscriptionId: string) => (await (await ledgerDb()).subscriptionExtension.findMany({ where: { subscriptionId } })) as ExtRow[];

/**
 * A scheduled cancel inside the current cycle (from its paid end on) is a cancel at the period end: it follows the derived date.
 * A cancel date before the paid end (none of our flows make one) is left alone.
 */
const cancelFollows = (sub: SubShape, target: number, paidEnd: number) =>
  sub.cancel_at && sub.cancel_at >= paidEnd - SLACK && sub.cancel_at !== target ? { cancel_at: target } : {};

const isIdempotencyMismatch = (e: unknown) => {
  const x = e as { type?: string; code?: string; message?: string };
  return x?.type === "StripeIdempotencyError" || x?.code === "idempotency_key_in_use" || /idempotency/i.test(x?.message ?? "");
};

/**
 * Phase 2: writes the derived date of the row's cycle, only while that cycle is the current one. Direction rules (hard guard):
 *   - up: always (a lost or late write is repaired upward);
 *   - down: only by what a removed or VOID row of this cycle explains (e.g. a write that still carried the free month landed
 *     after the month was removed), and never below the cycle's paid end. An end pushed later by anything else is left alone.
 * Then reads back and repairs (3 passes) with the same rules. Metadata always goes with the keyed request.
 */
async function writeDerived(stripe: ExtStripe, subId: string, paidEnd: number, key: string | null, metadata?: Record<string, string>) {
  const plan = async () => {
    const sub = await stripe.subscriptions.retrieve(subId);
    const rows = await allRows(subId);
    const cyc = currentCycle(sub, rows);
    const inCycle = rows.filter((r) => secondsOf(r.paidEnd) === paidEnd);
    const target = Math.max(paidEnd, targetOf({ paidEnd, active: inCycle.filter(live) }));
    const takenBack = inCycle.filter((r) => !live(r)).reduce((n, r) => n + r.seconds, 0);
    const end = currentEnd(sub) ?? 0;
    const current = cyc.paidEnd === paidEnd;
    const moveEnd = target > end || (target < end - SLACK && end <= target + takenBack + SLACK);
    const ok = current && (moveEnd || Object.keys(cancelFollows(sub, moveEnd ? target : end, paidEnd)).length > 0);
    return { sub, target: moveEnd ? target : end, end, ok, current };
  };
  let p = await plan();
  if (key) {
    try {
      if (p.ok) {
        await stripe.subscriptions.update(subId, { trial_end: p.target, proration_behavior: "none", ...(metadata ? { metadata } : {}), ...cancelFollows(p.sub, p.target, paidEnd) }, { idempotencyKey: key });
      } else if (metadata && p.current) {
        // Nothing to move (another writer already got there): still record the metadata (e.g. founderBonus) once, alone.
        const known = (p.sub as { metadata?: Record<string, string> }).metadata ?? {};
        if (Object.entries(metadata).some(([k, v]) => known[k] !== v)) await stripe.subscriptions.update(subId, { metadata }, { idempotencyKey: `${key}-meta` });
      }
    } catch (e) {
      if (!isIdempotencyMismatch(e)) throw e;
    }
  }
  for (let pass = 0; pass < 3; pass++) {
    p = await plan();
    if (!p.ok) return p.current ? Math.max(p.end, p.target) : p.end;
    await stripe.subscriptions.update(subId, { trial_end: p.target, proration_behavior: "none", ...cancelFollows(p.sub, p.target, paidEnd) }, { idempotencyKey: `soji-ext-repair-${subId}-${p.target}-${pass}` });
  }
  return p.target;
}

export type AddResult = { state: "applied" | "already" | "void"; target: number; paidEnd: number; seconds: number };

/**
 * Adds one extension (idempotent by kind + ref). Phase 1 (locked, DB only): choose the current cycle from the ledger and the
 * subscription (currentCycle), then record the row PENDING, or re-attach a PENDING row left from an earlier cycle to the
 * current one. Phase 2: Stripe with the key `soji-ext-<row id>`, mark APPLIED, verify and repair.
 */
export async function addExtension(
  stripe: ExtStripe,
  sub: { id: string; accountId: string },
  ext: { kind: ExtKind; ref: string; seconds: (start: number) => number; metadata?: Record<string, string> },
  now = new Date(),
): Promise<AddResult> {
  const liveSub = await stripe.subscriptions.retrieve(sub.id);
  if (!currentEnd(liveSub)) throw new Error("subscription without an end");
  const rec = await withSubscriptionLock(sub.id, async (tx) => {
    const rows = (await tx.subscriptionExtension.findMany({ where: { subscriptionId: sub.id } })) as ExtRow[];
    const c = currentCycle(liveSub, rows, now);
    const known = rows.find((r) => r.kind === ext.kind && r.ref === ext.ref);
    if (known?.status === "VOID") {
      // Made VOID by the daily pass (e.g. an invite held back) and now earned after all: counts again, in the current cycle.
      const revived = await tx.subscriptionExtension.update({ where: { id: known.id }, data: { status: "PENDING", paidEnd: new Date(c.paidEnd * 1000), appliedAt: new Date() } });
      return { row: revived as ExtRow, fresh: true };
    }
    if (known) {
      if (known.status === "PENDING" && !known.removedAt && secondsOf(known.paidEnd) !== c.paidEnd) {
        // R4-M1: the period that just ended may already have included it (Stripe took the write, the answer was lost, then
        // renewed): its paid end + the APPLIED days of that cycle + this row's days = where the new period started. Then it was
        // applied; nothing more to do.
        const oldEnd = secondsOf(known.paidEnd);
        const applied = rows.filter((r) => live(r) && r.status === "APPLIED" && secondsOf(r.paidEnd) === oldEnd).reduce((n, r) => n + r.seconds, 0);
        const started = liveSub.items?.data?.[0]?.current_period_start ?? null;
        if (started != null && Math.abs(started - (oldEnd + applied + known.seconds)) <= SLACK) {
          const done = await tx.subscriptionExtension.update({ where: { id: known.id }, data: { status: "APPLIED" } });
          return { row: done as ExtRow, fresh: false, settled: true };
        }
        // R3-I2: left from an earlier cycle and never applied; its days now come after the current paid end.
        const moved = await tx.subscriptionExtension.update({ where: { id: known.id }, data: { paidEnd: new Date(c.paidEnd * 1000), appliedAt: new Date() } });
        return { row: moved as ExtRow, fresh: false };
      }
      return { row: known, fresh: false };
    }
    const row = await tx.subscriptionExtension.create({
      data: { subscriptionId: sub.id, accountId: sub.accountId, kind: ext.kind, ref: ext.ref, paidEnd: new Date(c.paidEnd * 1000), seconds: ext.seconds(targetOf(c)), status: "PENDING" },
    });
    return { row: row as ExtRow, fresh: true };
  });
  const { row } = rec;
  if ("settled" in rec && rec.settled) return { state: "already", target: currentEnd(liveSub)!, paidEnd: secondsOf(row.paidEnd), seconds: row.seconds };
  if (row.status === "VOID") return { state: "void", target: currentEnd(liveSub)!, paidEnd: secondsOf(row.paidEnd), seconds: row.seconds };
  if (row.removedAt) throw new Error("extension was removed");
  const target = await writeDerived(stripe, sub.id, secondsOf(row.paidEnd), row.status === "APPLIED" ? null : `soji-ext-${row.id}`, ext.metadata);
  if (row.status !== "APPLIED") await (await ledgerDb()).subscriptionExtension.updateMany({ where: { id: row.id, status: "PENDING" }, data: { status: "APPLIED" } });
  return { state: rec.fresh || row.status === "PENDING" ? "applied" : "already", target, paidEnd: secondsOf(row.paidEnd), seconds: row.seconds };
}

/**
 * Removes one extension (the founder free month on a month-1 cancel or refund): phase 1 marks it removed (locked, DB only);
 * phase 2 writes the derived date of its cycle with the key `soji-ext-remove-<row id>`, if that cycle is still the current one.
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
  const target = await writeDerived(stripe, subId, secondsOf(rec.row.paidEnd), `soji-ext-remove-${rec.row.id}`, ext.metadata);
  return { state: rec.already ? "already" : "removed", target };
}

/** Marks a row that cannot be resolved (subscription gone or the reward withdrawn): never counted again. */
export async function voidExtension(id: string) {
  await (await ledgerDb()).subscriptionExtension.updateMany({ where: { id, status: "PENDING" }, data: { status: "VOID" } });
}

/** Re-derives a subscription's date for one cycle (after VOID rows), with the same guards. */
export async function settleCycle(stripe: ExtStripe, subId: string, paidEnd: Date) {
  return writeDerived(stripe, subId, secondsOf(paidEnd), null);
}

/** Rows PENDING for more than `olderThanMs` (the daily reconcile pass). */
export async function stalePending(now = new Date(), olderThanMs = 3_600_000, take = 200) {
  return (await (await ledgerDb()).subscriptionExtension.findMany({
    where: { status: "PENDING", removedAt: null, appliedAt: { lt: new Date(now.getTime() - olderThanMs) } },
    orderBy: { appliedAt: "asc" },
    take,
  })) as (ExtRow & { subscriptionId: string; accountId: string })[];
}

/** Ledger rows per account (for labels and MRR). */
export async function extensionsFor(accountIds: string[]) {
  if (!accountIds.length) return new Map<string, ExtRow[]>();
  const rows = (await appDb().subscriptionExtension.findMany({ where: { accountId: { in: accountIds } } })) as (ExtRow & { accountId: string })[];
  const out = new Map<string, ExtRow[]>();
  for (const r of rows) out.set(r.accountId, [...(out.get(r.accountId) ?? []), r]);
  return out;
}

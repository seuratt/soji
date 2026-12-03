import { endsAtPeriodEnd } from "./billing";
import type { Prisma } from "@prisma/client";
import { appDb, stripeTransaction, usingAppPostgres } from "./db";

/**
 * APP-138 · Support projection of the Stripe subscription and invoice. Pure functions turn Stripe objects into rows; writers
 * keep the newest data by Stripe time, so retries and out-of-order webhooks never move it back. Access is not decided here:
 * AcademyLearner.plan (webhook) and the App rules stay the source of truth.
 */
export const CADENCES = { month: "MONTHLY", year: "YEARLY" } as const;
export type InvoiceKind = "PAID" | "ZERO" | "RECOVERED" | "FAILED" | "RETRY" | "ONE_OFF" | "OPEN";

type Ref = string | { id: string } | null | undefined;
const idOf = (x: Ref) => (typeof x === "string" ? x : (x?.id ?? null));
const at = (seconds: number | null | undefined) => (seconds ? new Date(seconds * 1000) : null);

export type SubShape = {
  id: string; status: string; cancel_at_period_end: boolean; canceled_at?: number | null; cancel_at?: number | null;
  current_period_start?: number | null; current_period_end?: number | null;
  items: { data: { current_period_start?: number | null; current_period_end?: number | null;
    price: { id: string; unit_amount: number | null; currency: string; recurring?: { interval: string; interval_count?: number } | null } }[] };
};

/** Cadence comes from the subscription item's recurring price (the ticket asks for the Stripe item, not our plan). */
export function projectSubscription(sub: SubShape) {
  const item = sub.items.data[0];
  const interval = item?.price.recurring?.interval;
  const count = item?.price.recurring?.interval_count ?? 1;
  return {
    subscriptionId: sub.id,
    status: sub.status,
    cadence: count === 1 && (interval === "month" || interval === "year") ? CADENCES[interval] : interval ? "OTHER" : null,
    priceId: item?.price.id ?? null,
    amountCents: item?.price.unit_amount ?? null,
    currency: item?.price.currency?.toUpperCase() ?? null,
    periodStart: at(item?.current_period_start ?? sub.current_period_start),
    periodEnd: at(item?.current_period_end ?? sub.current_period_end),
    cancelAtPeriodEnd: endsAtPeriodEnd({ cancel_at_period_end: sub.cancel_at_period_end, cancel_at: sub.cancel_at, current_period_end: item?.current_period_end ?? sub.current_period_end ?? null }),
    canceledAt: at(sub.canceled_at),
  };
}

export type InvoiceShape = {
  id?: string | null; status?: string | null; amount_paid: number; amount_due: number; currency: string; created: number;
  attempt_count: number; next_payment_attempt?: number | null; billing_reason?: string | null;
  subscription?: Ref; parent?: { subscription_details?: { subscription?: Ref } | null } | null;
};
export const invoiceSubscription = (inv: InvoiceShape) => idOf(inv.subscription ?? inv.parent?.subscription_details?.subscription ?? null);

/**
 * Settled, zero, recovered after a failure, first failure, failed retry, one-off charge (no subscription) or still open.
 * `paid` is what the webhook says happened (invoice.paid / invoice.payment_failed); null when only the object is known.
 */
export function classifyInvoice(inv: InvoiceShape, paid: boolean | null): InvoiceKind {
  if (!invoiceSubscription(inv) || inv.billing_reason === "manual") return "ONE_OFF";
  const settled = paid ?? inv.status === "paid";
  if (settled) return inv.amount_paid === 0 ? "ZERO" : inv.attempt_count > 1 ? "RECOVERED" : "PAID";
  if (paid === false) return inv.attempt_count > 1 ? "RETRY" : "FAILED";
  return "OPEN";
}

export function projectInvoice(inv: InvoiceShape, paid: boolean | null) {
  const kind = classifyInvoice(inv, paid);
  const settled = kind === "PAID" || kind === "ZERO" || kind === "RECOVERED";
  return {
    invoiceId: inv.id ?? null,
    invoiceKind: kind,
    invoiceStatus: settled ? "paid" : (inv.status ?? null),
    invoiceAmountCents: settled ? inv.amount_paid : inv.amount_due,
    invoiceCurrency: inv.currency.toUpperCase(),
    invoiceAt: at(inv.created),
    invoiceAttempts: inv.attempt_count,
    // Stripe only sets a next attempt while it will retry; a settled invoice has none.
    nextAttemptAt: settled ? null : at(inv.next_payment_attempt),
  };
}

type Tx = Prisma.TransactionClient;
type BillingRow = Awaited<ReturnType<Tx["billingState"]["findUnique"]>>;

/** One row per account, locked for the read-compare-write. Joins the Stripe webhook transaction when there is one. */
async function withRow<T>(accountId: string, work: (tx: Tx, row: NonNullable<BillingRow>) => Promise<T>) {
  const run = async (tx: Tx) => {
    // Two first events for the same account may both try to create the row; the loser just uses it.
    await tx.billingState.createMany({ data: [{ accountId }], skipDuplicates: true });
    if (usingAppPostgres()) await tx.$queryRaw`SELECT 1 FROM "BillingState" WHERE "accountId" = ${accountId} FOR UPDATE`;
    else await tx.$queryRaw`SELECT 1 FROM BillingState WHERE accountId = ${accountId} FOR UPDATE`;
    return work(tx, (await tx.billingState.findUnique({ where: { accountId } }))!);
  };
  const current = stripeTransaction();
  if (current) return run(current as unknown as Tx);
  return appDb().$transaction((tx) => run(tx as unknown as Tx));
}

const newer = (incoming: Date, stored: Date | null) => !stored || incoming.getTime() >= stored.getTime();

/** Subscription fields, unless a newer Stripe state was already recorded. Returns false when skipped as stale. */
export function recordSubscriptionState(accountId: string, sub: SubShape, sourceAt: Date) {
  return withRow(accountId, async (tx, row) => {
    if (!newer(sourceAt, row.subscriptionSourceAt)) return false;
    await tx.billingState.update({
      where: { accountId },
      data: { ...projectSubscription(sub), subscriptionSourceAt: sourceAt, syncState: "CONFIRMED", syncError: null, syncedAt: new Date() },
    });
    return true;
  });
}

/** Invoice fields: a newer invoice replaces the shown one; the same invoice only moves forward in Stripe time. */
export function recordInvoiceState(accountId: string, inv: InvoiceShape, paid: boolean | null, sourceAt: Date) {
  return withRow(accountId, async (tx, row) => {
    const projected = projectInvoice(inv, paid);
    const sameInvoice = !!row.invoiceId && row.invoiceId === projected.invoiceId;
    const fresher = sameInvoice ? newer(sourceAt, row.invoiceSourceAt) : !row.invoiceAt || (projected.invoiceAt?.getTime() ?? 0) >= row.invoiceAt.getTime();
    if (!fresher) return false;
    await tx.billingState.update({
      where: { accountId },
      data: { ...projected, invoiceSourceAt: sourceAt, syncState: "CONFIRMED", syncError: null, syncedAt: new Date() },
    });
    return true;
  });
}

/** Stripe could not be reached for this account: keep the last known data, flagged as unconfirmed. Never throws. */
export async function markBillingUnconfirmed(accountId: string, reason: string) {
  try {
    await appDb().billingState.upsert({
      where: { accountId },
      create: { accountId, syncState: "UNCONFIRMED", syncError: reason.slice(0, 120), syncedAt: new Date() },
      update: { syncState: "UNCONFIRMED", syncError: reason.slice(0, 120), syncedAt: new Date() },
    });
  } catch (error) {
    console.error("[app] could not flag billing state", error instanceof Error ? error.message : error);
  }
}

/** What the support views show: projection plus where and when it came from. */
export function billingSummary(row: NonNullable<BillingRow> | null) {
  if (!row) return null;
  return {
    ...row,
    source: "Stripe",
    confirmed: row.syncState === "CONFIRMED",
  };
}

import type Stripe from "stripe";
import { appDb } from "@/lib/app/db";
import { prisma } from "@/lib/prisma";
import { bfBonusMonth } from "@/lib/pro/black-friday";
import { DAY_MS, WINDOW_MS } from "@/lib/pro/window";

/**
 * Black Friday free month for founder group 1 (APP-555, owner decisions D4 + D5, LANCAMENTO §3). Applied by the server when the
 * first invoice of the subscription is paid, never through codes sent by e-mail.
 *   Yearly:  the renewal moves one month later (trial_end = end of the paid year + 1 month, no proration): a 13-month first year.
 *   Monthly, default ("extend"): the same move, so the next charge comes one month later (month 2 free, then the group price).
 *   Monthly, "coupon" (AppSetting founder_bonus_monthly = "coupon"): the founder coupon (100 % off, "once") goes on the subscription
 *   and the 2nd invoice is 0 €. Not the default: the Stripe sandbox showed that a switch to yearly during the 1st month makes the
 *   coupon pay the whole yearly switch invoice (0 € for a year). See APP-555 and founder-bonus.sandbox.integration.test.ts.
 * Eligible: the list row is group 1, saved before the deadline and not released (bfBonusMonth), the subscription was started for
 * that row (metadata.founderSeatId), the first payment landed inside the founder window, and the bonus was never applied
 * (ProWaitlist.bonusAppliedAt, claimed before the Stripe call so it can never be applied twice).
 *
 * The coupon id comes from FOUNDER_BF_COUPON_ID or the AppSetting "founder_bf_coupon_id"; it is checked against Stripe (100 % off,
 * once) before use. No id is written in the code.
 */
export const BONUS_COUPON_KEY = "founder_bf_coupon_id";
export const BONUS_MONTHLY_KEY = "founder_bonus_monthly";
export type MonthlyMode = "extend" | "coupon";

/** The free week (app-billing.ts startTrial). */
export const TRIAL_DAYS_MS = 7 * DAY_MS;

export type DeadlineAccount = { trialEndsAt?: Date | null; trialUsedAt?: Date | null; founderWindowEndsAt?: Date | null };

/**
 * Last moment to subscribe and still get the free month (D4: the free week + 3 days). Computed from the account's own trial dates,
 * whether or not app_trial_emails_enabled is on: that switch only gates the e-mails and the forfeit, never the bonus window
 * (APP-555 fix round 1). A window already opened by the day-1 notice wins. Null: the free week has not started yet.
 */
export function bonusDeadline(acc: DeadlineAccount | null | undefined): Date | null {
  if (!acc) return null;
  if (acc.founderWindowEndsAt) return acc.founderWindowEndsAt;
  if (acc.trialEndsAt) return new Date(acc.trialEndsAt.getTime() + WINDOW_MS);
  if (acc.trialUsedAt) return new Date(acc.trialUsedAt.getTime() + TRIAL_DAYS_MS + WINDOW_MS);
  return null;
}

export type BonusRow = { id: string; wave: number | null; consentAt: Date; forfeitedAt: Date | null; bonusAppliedAt: Date | null };
export type BonusInput = {
  billingReason: string | null | undefined;
  row: BonusRow | null;
  seatId: string | undefined;
  group: string | undefined;
  interval: string | null | undefined;
  status: string;
  cancelAtPeriodEnd: boolean;
  /** When the first invoice was paid. */
  paidAt: Date;
  /** Last moment to subscribe for the bonus (bonusDeadline; null: the free week has not started, so paying now is in time). */
  windowEndsAt: Date | null;
  /** End of the period just paid (unix seconds). */
  periodEnd: number | null;
  /** How the monthly bonus is given (default "extend"). */
  monthlyMode?: MonthlyMode;
};
export type BonusDecision =
  | { apply: "coupon" }
  | { apply: "extend"; trialEnd: number }
  | { skip: "not_first_invoice" | "no_row" | "seat_mismatch" | "not_eligible" | "already" | "after_window" | "not_active" | "canceling" | "no_period" | "interval" };

/** The same day one calendar month later (UTC), clamped to the month's last day (31 Jan → 28/29 Feb). */
export function addMonth(unixSeconds: number) {
  const d = new Date(unixSeconds * 1000);
  const y = d.getUTCFullYear();
  const m = d.getUTCMonth() + 1;
  const last = new Date(Date.UTC(y, m + 1, 0)).getUTCDate();
  const out = Date.UTC(y, m, Math.min(d.getUTCDate(), last), d.getUTCHours(), d.getUTCMinutes(), d.getUTCSeconds());
  return Math.floor(out / 1000);
}

/** Pure decision for one paid invoice. */
export function bonusDecision(i: BonusInput): BonusDecision {
  if (i.billingReason !== "subscription_create") return { skip: "not_first_invoice" };
  if (!i.row) return { skip: "no_row" };
  // The subscription must have been started for this seat (legacy checkouts only carried the group).
  if (i.seatId ? i.seatId !== i.row.id : i.group !== "1") return { skip: "seat_mismatch" };
  if (!bfBonusMonth(i.row)) return { skip: "not_eligible" };
  if (i.row.bonusAppliedAt) return { skip: "already" };
  if (i.windowEndsAt && i.paidAt.getTime() > i.windowEndsAt.getTime()) return { skip: "after_window" };
  if (i.status !== "active") return { skip: "not_active" };
  // Cancelled before the 2nd month: nothing to give (D4: "cancelar antes do 2.º mês perde o bónus").
  if (i.cancelAtPeriodEnd) return { skip: "canceling" };
  if (i.interval === "month" && i.monthlyMode === "coupon") return { apply: "coupon" };
  if (i.interval === "month" || i.interval === "year") return i.periodEnd ? { apply: "extend", trialEnd: addMonth(i.periodEnd) } : { skip: "no_period" };
  return { skip: "interval" };
}

/**
 * The free month is still to come for this list row (shown on the plan page and in Checkout; the webhook decides for real).
 * With an account, also only while its deadline (bonusDeadline) has not passed.
 */
export const bonusPromised = (row: (BonusRow & { confirmedAt?: Date | null }) | null | undefined, acc?: DeadlineAccount | null, now = new Date()) => {
  if (!row || row.wave !== 1 || row.bonusAppliedAt || !bfBonusMonth(row)) return false;
  const deadline = acc ? bonusDeadline(acc) : null;
  return !deadline || now.getTime() <= deadline.getTime();
};

const INTL = { en: "en-GB", pt: "pt-PT", es: "es-ES" } as const;

/**
 * The "{deadline}" of the free-month copy (APP-555 fix round 1, I2): the person's own date and time when their free week has
 * started, otherwise "3 days after your 7-day trial ends".
 */
export function bonusDeadlineText(acc: DeadlineAccount | null | undefined, l: "en" | "pt" | "es", timeZone?: string | null, generic?: string): string {
  const d = bonusDeadline(acc);
  if (!d) return generic ?? "";
  const opts: Intl.DateTimeFormatOptions = { day: "numeric", month: "long", hour: "2-digit", minute: "2-digit", timeZoneName: "short" };
  try {
    return new Intl.DateTimeFormat(INTL[l], { ...opts, timeZone: timeZone ?? "Europe/Lisbon" }).format(d);
  } catch {
    return new Intl.DateTimeFormat(INTL[l], { ...opts, timeZone: "UTC" }).format(d);
  }
}

export async function monthlyMode(): Promise<MonthlyMode> {
  const row = await prisma.appSetting.findUnique({ where: { key: BONUS_MONTHLY_KEY } }).catch(() => null);
  return row?.value.trim() === "coupon" ? "coupon" : "extend";
}

export async function bonusCouponId(): Promise<string | null> {
  const env = process.env.FOUNDER_BF_COUPON_ID?.trim();
  if (env) return env;
  const row = await prisma.appSetting.findUnique({ where: { key: BONUS_COUPON_KEY } }).catch(() => null);
  return row?.value.trim() || null;
}


export type BonusOutcome = BonusDecision | { skip: "no_account" | "no_coupon" | "coupon_invalid" } | { applied: "coupon" | "extend"; sub: Stripe.Subscription };

/**
 * Applies the free month for a paid invoice when it is due. Safe to repeat (webhook retries): the row is claimed first, the
 * Stripe call carries an idempotency key, and a failed call releases the claim and throws so Stripe retries the event.
 */
export async function applyFounderBonus(
  inv: Stripe.Invoice,
  sub: Stripe.Subscription,
  stripe: Stripe,
  acc: { id: string; email: string } & DeadlineAccount,
  sourceAt = new Date(),
): Promise<BonusOutcome> {
  if (inv.billing_reason !== "subscription_create") return { skip: "not_first_invoice" };
  const { founderRowFor } = await import("@/lib/pro/waitlist");
  const row = await founderRowFor(acc);
  const item = sub.items.data[0];
  const paidAt = inv.status_transitions?.paid_at ? new Date(inv.status_transitions.paid_at * 1000) : sourceAt;
  const decision = bonusDecision({
    billingReason: inv.billing_reason,
    row,
    seatId: sub.metadata?.founderSeatId,
    group: sub.metadata?.group,
    interval: item?.price.recurring?.interval,
    status: sub.status,
    cancelAtPeriodEnd: sub.cancel_at_period_end || !!sub.cancel_at,
    paidAt,
    windowEndsAt: bonusDeadline(acc),
    periodEnd: item?.current_period_end ?? null,
    monthlyMode: item?.price.recurring?.interval === "month" ? await monthlyMode() : "extend",
  });
  if ("skip" in decision || !row) return decision;

  let coupon: string | null = null;
  if (decision.apply === "coupon") {
    coupon = await bonusCouponId();
    if (!coupon) {
      console.warn("[app] founder free month: no coupon configured (FOUNDER_BF_COUPON_ID)", sub.id);
      return { skip: "no_coupon" };
    }
    const c = await stripe.coupons.retrieve(coupon).catch(() => null);
    if (!c?.valid || c.percent_off !== 100 || c.duration !== "once") {
      console.warn("[app] founder free month: the configured coupon is not 100 % off once", sub.id);
      return { skip: "coupon_invalid" };
    }
  }

  const paidUntil = item?.current_period_end ?? null;
  const claim = await appDb().proWaitlist.updateMany({
    where: { id: row.id, bonusAppliedAt: null, forfeitedAt: null },
    data: { bonusAppliedAt: new Date(), bonusPaidUntil: paidUntil ? new Date(paidUntil * 1000) : null },
  });
  if (!claim.count) return { skip: "already" };
  try {
    const key = `soji555_bonus_${row.id}_${sub.id}`;
    // The end of the paid first period travels with the subscription, so an early cancel or refund can take the bonus back.
    const metadata = { founderBonus: item?.price.recurring?.interval === "month" ? "month" : "year", founderBonusPaidUntil: String(paidUntil ?? "") };
    const updated = decision.apply === "coupon"
      ? await stripe.subscriptions.update(sub.id, { discounts: [{ coupon: coupon! }], metadata }, { idempotencyKey: key })
      : await stripe.subscriptions.update(sub.id, { trial_end: decision.trialEnd, proration_behavior: "none", metadata }, { idempotencyKey: key });
    return { applied: decision.apply, sub: updated };
  } catch (e) {
    await appDb().proWaitlist.updateMany({ where: { id: row.id }, data: { bonusAppliedAt: null, bonusPaidUntil: null } }).catch(() => {});
    throw e;
  }
}

/**
 * D4: cancelling (portal or admin) or being refunded while still inside the paid first period loses the free month.
 * The extension is undone so access ends at the original paid date (trial_end back to it; cancel_at too when Stripe set one),
 * or, in coupon mode, the unused coupon is removed. Once the free month has started nothing changes: a cancel then ends at
 * the end of the free month. Returns the updated subscription, or null when there was nothing to undo. Idempotent.
 */
export async function revokeFounderBonus(sub: Stripe.Subscription, stripe: Pick<Stripe, "subscriptions">, reason: "cancel" | "refund", now = new Date()): Promise<Stripe.Subscription | null> {
  const kind = sub.metadata?.founderBonus;
  if (kind !== "month" && kind !== "year") return null;
  const paidUntil = Number(sub.metadata?.founderBonusPaidUntil);
  if (!Number.isFinite(paidUntil) || paidUntil <= 0 || now.getTime() >= paidUntil * 1000) return null;
  if (!["active", "trialing", "past_due"].includes(sub.status)) return null;
  if (reason === "cancel" && !sub.cancel_at_period_end && !sub.cancel_at) return null;
  const metadata = { founderBonus: "removed", founderBonusRemoved: reason };
  const coupon = !sub.trial_end || sub.trial_end <= paidUntil;
  const params: Stripe.SubscriptionUpdateParams = coupon
    ? { discounts: "", metadata }
    : { trial_end: paidUntil, proration_behavior: "none", metadata, ...(sub.cancel_at && sub.cancel_at > paidUntil ? { cancel_at: paidUntil } : {}) };
  const updated = await stripe.subscriptions.update(sub.id, params, { idempotencyKey: `soji555_revoke_${sub.id}_${paidUntil}` });
  // Round 2 (R2-I2): the list row says so too (bonusAppliedAt stays, so the bonus can never be applied again). Undoing the cancel
  // later does not give it back (Lead decision 02/12, DECISIONS.md, for Pedro to confirm).
  const seatId = sub.metadata?.founderSeatId;
  if (seatId && seatId !== "none") {
    await appDb().proWaitlist.updateMany({ where: { id: seatId, bonusAppliedAt: { not: null }, bonusRemovedAt: null }, data: { bonusRemovedAt: new Date() } });
  }
  console.info("[app] founder free month removed", sub.id, reason, sub.metadata?.accountId ?? "");
  return updated;
}

type RefundStripe = Pick<Stripe, "invoicePayments" | "invoices" | "subscriptions">;

/** The subscription a refunded payment belonged to (through its invoice), or null for any other payment. */
export async function refundedSubscription(paymentIntent: string, stripe: RefundStripe): Promise<Stripe.Subscription | null> {
  const payments = await stripe.invoicePayments.list({ payment: { type: "payment_intent", payment_intent: paymentIntent }, limit: 1 });
  const inv = payments.data[0]?.invoice;
  const invoice = typeof inv === "string" ? await stripe.invoices.retrieve(inv) : inv && !("deleted" in inv && inv.deleted) ? (inv as Stripe.Invoice) : null;
  const subRef = invoice?.parent?.subscription_details?.subscription;
  if (!subRef) return null;
  return typeof subRef === "string" ? await stripe.subscriptions.retrieve(subRef) : subRef;
}

/** charge.refunded for a SOJI Pro subscription payment: finds the subscription and takes the bonus back if still early. */
export async function revokeFounderBonusOnRefund(paymentIntent: string, stripe: RefundStripe, now = new Date()) {
  const sub = await refundedSubscription(paymentIntent, stripe);
  return sub ? revokeFounderBonus(sub, stripe, "refund", now) : null;
}

/**
 * The work for a refunded SOJI Pro subscription payment (remove the free month if still early, then resync the account), or
 * null when the payment is not a SOJI Pro subscription's. Both webhook paths use it: MySQL runs it directly, PostgreSQL runs it
 * inside recordPostgresStripeEvent (round 2, N-M4).
 */
export async function appRefundWork(paymentIntent: string, stripe: RefundStripe, now = new Date()): Promise<(() => Promise<void>) | null> {
  const sub = await refundedSubscription(paymentIntent, stripe);
  const { isAppSubscription, syncSubscription } = await import("./billing-sync");
  if (!sub || !isAppSubscription(sub)) return null;
  return async () => {
    const changed = await revokeFounderBonus(sub, stripe, "refund", now);
    if (changed) await syncSubscription(changed);
  };
}

export type BonusPhase = "paid" | "free" | "removed" | null;

/**
 * Where a founder subscription with the free month is (fix round 1 M5). Stripe shows the moved renewal as "trialing" for the
 * whole first period: before the paid date it is a normal paid period, after it the free month (0 € in the MRR).
 */
export function bonusPhase(status: string | null | undefined, paidUntil: Date | null | undefined, now = new Date(), removed = false): BonusPhase {
  if (status !== "trialing" || !paidUntil) return null;
  // Taken back (round 2): the rest of the paid period is a normal paid period, no free month follows.
  if (removed) return "removed";
  return now.getTime() >= paidUntil.getTime() ? "free" : "paid";
}

/** End of the paid first period per account, for accounts whose founder row got the free month (linked row or same e-mail). */
export async function bonusPaidUntilFor(accounts: { id: string; email: string }[]): Promise<Map<string, { until: Date; removed: boolean }>> {
  if (!accounts.length) return new Map();
  const rows = await appDb().proWaitlist.findMany({
    where: { bonusPaidUntil: { not: null }, OR: [{ accountId: { in: accounts.map((a) => a.id) } }, { accountId: null, email: { in: accounts.map((a) => a.email.trim().toLowerCase()) } }] },
    select: { accountId: true, email: true, bonusPaidUntil: true, bonusRemovedAt: true },
  });
  const out = new Map<string, { until: Date; removed: boolean }>();
  for (const a of accounts) {
    const row = rows.find((r) => r.accountId === a.id) ?? rows.find((r) => !r.accountId && r.email === a.email.trim().toLowerCase());
    if (row?.bonusPaidUntil) out.set(a.id, { until: row.bonusPaidUntil, removed: !!row.bonusRemovedAt });
  }
  return out;
}


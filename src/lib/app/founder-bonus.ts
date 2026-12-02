import type Stripe from "stripe";
import { appDb } from "@/lib/app/db";
import { prisma } from "@/lib/prisma";
import { bfBonusMonth } from "@/lib/pro/black-friday";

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
  /** End of the founder window when it has started (null: still in the free week, or the window is not enforced). */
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

/** The free month is still to come for this list row (shown on the plan page and in Checkout; the webhook decides for real). */
export const bonusPromised = (row: (BonusRow & { confirmedAt?: Date | null }) | null | undefined) =>
  !!row && row.wave === 1 && !row.bonusAppliedAt && bfBonusMonth(row);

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
  acc: { id: string; email: string; founderWindowEndsAt: Date | null },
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
    cancelAtPeriodEnd: sub.cancel_at_period_end,
    paidAt,
    windowEndsAt: acc.founderWindowEndsAt,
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

  const claim = await appDb().proWaitlist.updateMany({ where: { id: row.id, bonusAppliedAt: null, forfeitedAt: null }, data: { bonusAppliedAt: new Date() } });
  if (!claim.count) return { skip: "already" };
  try {
    const key = `soji555_bonus_${row.id}_${sub.id}`;
    const updated = decision.apply === "coupon"
      ? await stripe.subscriptions.update(sub.id, { discounts: [{ coupon: coupon! }], metadata: { founderBonus: "month" } }, { idempotencyKey: key })
      : await stripe.subscriptions.update(sub.id, { trial_end: decision.trialEnd, proration_behavior: "none", metadata: { founderBonus: item?.price.recurring?.interval === "month" ? "month" : "year" } }, { idempotencyKey: key });
    return { applied: decision.apply, sub: updated };
  } catch (e) {
    await appDb().proWaitlist.updateMany({ where: { id: row.id }, data: { bonusAppliedAt: null } }).catch(() => {});
    throw e;
  }
}

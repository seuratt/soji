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
  // "trialing" too: invite days may already have moved the renewal (round 3).
  if (i.status !== "active" && i.status !== "trialing") return { skip: "not_active" };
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
  // Already on Stripe (an earlier attempt succeeded but our write did not): record it, never apply twice.
  const onStripe = sub.metadata?.founderBonus;
  if (row && (onStripe === "month" || onStripe === "year" || onStripe === "removed")) {
    await appDb().proWaitlist.updateMany({ where: { id: row.id, bonusAppliedAt: null }, data: { bonusAppliedAt: new Date() } });
    return { skip: "already" };
  }
  // Round 3 (invite days): one base for both features, the subscription's end right now (invite days included).
  const base = subscriptionEnd(sub);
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
    periodEnd: base,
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

  // The paid first period ends where the first invoice's line ends (invite days pushed before this webhook are not "paid").
  const paidUntil = inv.lines?.data?.[0]?.period?.end ?? item?.current_period_end ?? null;
  // The window is chosen once (first attempt) and reused, so a retry sends the same body with the same idempotency key.
  // If invite days moved the end after a failed first attempt, the window is chosen again from the new end, with a key of
  // its own (the old body was never applied: Stripe shows no founderBonus).
  const storedStart = row.bonusStartsAt ? Math.floor(row.bonusStartsAt.getTime() / 1000) : null;
  const reuse = decision.apply === "extend" && storedStart != null && row.bonusEndsAt && storedStart >= (base ?? 0);
  const window = decision.apply === "extend"
    ? reuse
      ? { start: storedStart!, end: Math.floor(row.bonusEndsAt!.getTime() / 1000) }
      : { start: base!, end: decision.trialEnd }
    : null;
  const keySuffix = decision.apply === "extend" && storedStart != null && !reuse ? `_${window!.start}` : "";
  const claim = await appDb().proWaitlist.updateMany({
    where: { id: row.id, bonusAppliedAt: null, forfeitedAt: null },
    data: {
      bonusAppliedAt: new Date(),
      bonusPaidUntil: paidUntil ? new Date(paidUntil * 1000) : null,
      ...(window ? { bonusStartsAt: new Date(window.start * 1000), bonusEndsAt: new Date(window.end * 1000) } : {}),
    },
  });
  if (!claim.count) return { skip: "already" };
  try {
    const key = `soji555_bonus_${row.id}_${sub.id}${keySuffix}`;
    // The paid date and the exact window travel with the subscription, so an early cancel or refund takes back only this month.
    const metadata = {
      founderBonus: item?.price.recurring?.interval === "month" ? "month" : "year",
      founderBonusPaidUntil: String(paidUntil ?? ""),
      founderBonusSeconds: window ? String(window.end - window.start) : "",
    };
    const updated = decision.apply === "coupon"
      ? await stripe.subscriptions.update(sub.id, { discounts: [{ coupon: coupon! }], metadata }, { idempotencyKey: key })
      : await stripe.subscriptions.update(sub.id, { trial_end: window!.end, proration_behavior: "none", metadata }, { idempotencyKey: key });
    return { applied: decision.apply, sub: updated };
  } catch (e) {
    // Only the claim is released; the chosen window stays for the retry.
    await appDb().proWaitlist.updateMany({ where: { id: row.id }, data: { bonusAppliedAt: null } }).catch(() => {});
    throw e;
  }
}

/** The subscription's current end: the later of trial_end and the item's period end (both features move it). */
export function subscriptionEnd(sub: { trial_end?: number | null; current_period_end?: number | null; items?: { data?: { current_period_end?: number | null }[] } }): number | null {
  const end = Math.max(sub.trial_end ?? 0, sub.items?.data?.[0]?.current_period_end ?? 0, sub.current_period_end ?? 0);
  return end > 0 ? end : null;
}

/**
 * D4: cancelling (portal or admin) or being refunded while still inside the paid first period loses the free month.
 * Round 3: only the bonus month is taken off: the new end is the current end minus the bonus window (founderBonusSeconds), so
 * invite days granted before or after the bonus stay. cancel_at follows when Stripe set one. Coupon mode: the unused coupon is
 * removed. Once the paid period is over nothing changes. Retry-safe: the target is chosen once and stored on the list row
 * (bonusRemovalTarget), the call carries the same idempotency key, and a subscription already marked "removed" only gets the row
 * updated. Returns the updated subscription, or null when there was nothing to undo.
 */
export async function revokeFounderBonus(sub: Stripe.Subscription, stripe: Pick<Stripe, "subscriptions">, reason: "cancel" | "refund", now = new Date()): Promise<Stripe.Subscription | null> {
  const kind = sub.metadata?.founderBonus;
  const seatId = sub.metadata?.founderSeatId && sub.metadata.founderSeatId !== "none" ? sub.metadata.founderSeatId : null;
  const markRow = () =>
    seatId ? appDb().proWaitlist.updateMany({ where: { id: seatId, bonusAppliedAt: { not: null }, bonusRemovedAt: null }, data: { bonusRemovedAt: new Date() } }) : null;
  if (kind === "removed") {
    await markRow();
    return null;
  }
  if (kind !== "month" && kind !== "year") return null;
  const paidUntil = Number(sub.metadata?.founderBonusPaidUntil);
  if (!Number.isFinite(paidUntil) || paidUntil <= 0 || now.getTime() >= paidUntil * 1000) return null;
  if (!["active", "trialing", "past_due"].includes(sub.status)) return null;
  if (reason === "cancel" && !sub.cancel_at_period_end && !sub.cancel_at) return null;
  const metadata = { founderBonus: "removed", founderBonusRemoved: reason };
  const seconds = Number(sub.metadata?.founderBonusSeconds) || 0;
  const end = subscriptionEnd(sub) ?? 0;
  const coupon = !seconds && (!sub.trial_end || sub.trial_end <= paidUntil);
  let params: Stripe.SubscriptionUpdateParams;
  let keyExtra = "";
  if (coupon) {
    params = { discounts: "", metadata };
  } else {
    // Rows from before round 3 have no stored window: the bonus was one calendar month on the paid date.
    const take = seconds || addMonth(paidUntil) - paidUntil;
    let target = Math.max(paidUntil, end - take);
    if (seatId) {
      await appDb().proWaitlist.updateMany({ where: { id: seatId, bonusRemovalTarget: null }, data: { bonusRemovalTarget: new Date(target * 1000) } });
      const stored = (await appDb().proWaitlist.findUnique({ where: { id: seatId }, select: { bonusRemovalTarget: true } }))?.bonusRemovalTarget;
      const storedTarget = stored ? Math.floor(stored.getTime() / 1000) : null;
      if (storedTarget != null && storedTarget >= target) target = storedTarget;
      else if (storedTarget != null) {
        // Invite days were added after a failed first attempt: keep them (new target, new key).
        await appDb().proWaitlist.update({ where: { id: seatId }, data: { bonusRemovalTarget: new Date(target * 1000) } });
        keyExtra = `_${target}`;
      }
    }
    params = { trial_end: target, proration_behavior: "none", metadata, ...(sub.cancel_at && sub.cancel_at > target ? { cancel_at: target } : {}) };
  }
  const updated = await stripe.subscriptions.update(sub.id, params, { idempotencyKey: `soji555_revoke_${sub.id}_${paidUntil}${keyExtra}` });
  // Round 2 (R2-I2): the list row says so too (bonusAppliedAt stays, so the bonus can never be applied again). Undoing the cancel
  // later does not give it back (Lead decision 02/12, DECISIONS.md, for Pedro to confirm).
  await markRow();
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

export type BonusPhase = "paid" | "free" | "invite" | "removed" | null;
export type ExtensionInfo = {
  /** Founder free month from the list row (never inferred from Stripe's "trialing" or trial_end). */
  bonus: { paidUntil: Date | null; start: Date | null; end: Date | null; removed: boolean } | null;
  /** Invite days added to the current renewal (ProReferral REWARDED "renewal" whose target is still ahead). */
  inviteDays: number;
};

/**
 * Where a paying subscription is when the founder free month and/or invite days moved its renewal (APP-555 r3).
 * Only founder data and invite data decide; Stripe's "trialing" alone never makes a free month.
 *   "free":    inside the founder free month window (row bonusStartsAt → bonusEndsAt).            MRR 0 €.
 *   "invite":  inside the invite days: after the paid period (or after the free month), before the renewal. MRR 0 €.
 *   "paid":    a paid period that will be followed by the free month or invite days.               MRR full price.
 *   "removed": the free month was taken back; the rest of the paid period is a normal paid period. MRR full price.
 * Decision (r3): invite days count 0 € in the MRR only while they run, like the free month; before and after, full price.
 */
export function billingPhase(i: { status: string | null | undefined; periodEnd: Date | null | undefined; now?: Date } & ExtensionInfo): BonusPhase {
  const now = (i.now ?? new Date()).getTime();
  const b = i.bonus;
  const active = !!b && !b.removed && !!b.paidUntil;
  const start = active ? (b!.start ?? b!.paidUntil!) : null;
  const end = active ? (b!.end ?? new Date(addMonth(Math.floor(b!.paidUntil!.getTime() / 1000)) * 1000)) : null;
  if (start && end && now >= start.getTime() && now < end.getTime()) return "free";
  const periodEnd = i.periodEnd?.getTime() ?? null;
  if (i.inviteDays > 0 && periodEnd && now < periodEnd) {
    // With an active free month the paid period ends at the paid date; without one, the invite days are the last days.
    const extStart = active ? b!.paidUntil!.getTime() : periodEnd - i.inviteDays * DAY_MS;
    if (now >= extStart) return "invite";
  }
  if (i.status === "trialing" && (b || i.inviteDays > 0)) return b?.removed ? "removed" : "paid";
  return null;
}

/** Fix round 1 helper kept for callers that only know the founder row (no invite days). */
export function bonusPhase(status: string | null | undefined, paidUntil: Date | null | undefined, now = new Date(), removed = false): BonusPhase {
  if (status !== "trialing" || !paidUntil) return null;
  return billingPhase({ status, periodEnd: null, now, inviteDays: 0, bonus: { paidUntil, start: null, end: null, removed } });
}

/** Founder free month (from the list row) and invite days (from ProReferral) per account. */
export async function extensionInfoFor(accounts: { id: string; email: string }[], now = new Date()): Promise<Map<string, ExtensionInfo>> {
  const out = new Map<string, ExtensionInfo>();
  if (!accounts.length) return out;
  const [rows, invites] = await Promise.all([
    appDb().proWaitlist.findMany({
      where: { bonusAppliedAt: { not: null }, OR: [{ accountId: { in: accounts.map((a) => a.id) } }, { accountId: null, email: { in: accounts.map((a) => a.email.trim().toLowerCase()) } }] },
      select: { accountId: true, email: true, bonusPaidUntil: true, bonusStartsAt: true, bonusEndsAt: true, bonusRemovedAt: true },
    }),
    appDb().proReferral.findMany({
      where: { accountId: { in: accounts.map((a) => a.id) }, status: "REWARDED", reason: "renewal", renewalTargetAt: { gt: now } },
      select: { accountId: true, days: true },
    }),
  ]);
  for (const a of accounts) {
    const row = rows.find((r) => r.accountId === a.id) ?? rows.find((r) => !r.accountId && r.email === a.email.trim().toLowerCase());
    const inviteDays = invites.filter((r) => r.accountId === a.id).reduce((n, r) => n + (r.days ?? 0), 0);
    const bonus = row ? { paidUntil: row.bonusPaidUntil, start: row.bonusStartsAt, end: row.bonusEndsAt, removed: !!row.bonusRemovedAt } : null;
    if (bonus || inviteDays) out.set(a.id, { bonus, inviteDays });
  }
  return out;
}

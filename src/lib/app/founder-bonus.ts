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
  /** Months between renewals (3 for the Onda B quarter): a coupon would give a whole period, so it always extends. */
  intervalCount?: number;
  /** Onda B: both founder groups get the extra month (bfBonusMonth). */
  allFounders?: boolean;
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
  if (!bfBonusMonth(i.row, i.allFounders)) return { skip: "not_eligible" };
  if (i.row.bonusAppliedAt) return { skip: "already" };
  if (i.windowEndsAt && i.paidAt.getTime() > i.windowEndsAt.getTime()) return { skip: "after_window" };
  // "trialing" too: invite days may already have moved the renewal (round 3).
  if (i.status !== "active" && i.status !== "trialing") return { skip: "not_active" };
  // Cancelled before the 2nd month: nothing to give (D4: "cancelar antes do 2.º mês perde o bónus").
  if (i.cancelAtPeriodEnd) return { skip: "canceling" };
  if (i.interval === "month" && i.monthlyMode === "coupon" && (i.intervalCount ?? 1) === 1) return { apply: "coupon" };
  if (i.interval === "month" || i.interval === "year") return i.periodEnd ? { apply: "extend", trialEnd: addMonth(i.periodEnd) } : { skip: "no_period" };
  return { skip: "interval" };
}

/**
 * The free month is still to come for this list row (shown on the plan page and in Checkout; the webhook decides for real).
 * With an account, also only while its deadline (bonusDeadline) has not passed.
 */
export const bonusPromised = (row: (BonusRow & { confirmedAt?: Date | null }) | null | undefined, acc?: DeadlineAccount | null, now = new Date(), allFounders = false) => {
  if (!row || (!allFounders && row.wave !== 1) || row.bonusAppliedAt || !bfBonusMonth(row, allFounders)) return false;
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
 * Applies the free month for a paid invoice when it is due. Safe to repeat (webhook retries) and safe next to the invite job:
 * the month is an entry of the subscription's extension ledger (subscription-extensions.ts), written under the per-subscription
 * lock, so the renewal date is always the paid end + every active extension.
 */
/** Onda B for this account: both founder groups keep the extra month. Off on any read error. */
async function allFoundersFor(acc: { email: string }): Promise<boolean> {
  try {
    const [{ getAppSettings }, { ondaBOn }] = await Promise.all([import("./settings"), import("@/lib/pro/onda-b")]);
    return ondaBOn(await getAppSettings(), acc, { env: "production" });
  } catch {
    return false;
  }
}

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
    periodEnd: subscriptionEnd(sub),
    monthlyMode: item?.price.recurring?.interval === "month" ? await monthlyMode() : "extend",
    intervalCount: item?.price.recurring?.interval_count ?? 1,
    allFounders: await allFoundersFor(acc),
  });
  if ("skip" in decision || !row) return decision;
  // The paid first period ends where the first invoice's line ends (invite days pushed before this webhook are not "paid").
  const paidUntil = inv.lines?.data?.[0]?.period?.end ?? item?.current_period_end ?? null;
  const metadata = { founderBonus: item?.price.recurring?.interval === "month" ? "month" : "year", founderBonusPaidUntil: String(paidUntil ?? "") };

  if (decision.apply === "extend") {
    const { addExtension } = await import("./subscription-extensions");
    // One calendar month from where the month starts (after any invite days already in this period).
    await addExtension(stripe as unknown as import("./subscription-extensions").ExtStripe, { id: sub.id, accountId: acc.id }, {
      kind: "BONUS", ref: row.id, metadata, seconds: (start) => addMonth(start) - start,
    });
    await appDb().proWaitlist.updateMany({ where: { id: row.id, bonusAppliedAt: null }, data: { bonusAppliedAt: new Date(), bonusPaidUntil: paidUntil ? new Date(paidUntil * 1000) : null } });
    return { applied: "extend", sub: await stripe.subscriptions.retrieve(sub.id) };
  }

  const coupon = await bonusCouponId();
  if (!coupon) {
    console.warn("[app] founder free month: no coupon configured (FOUNDER_BF_COUPON_ID)", sub.id);
    return { skip: "no_coupon" };
  }
  const c = await stripe.coupons.retrieve(coupon).catch(() => null);
  if (!c?.valid || c.percent_off !== 100 || c.duration !== "once") {
    console.warn("[app] founder free month: the configured coupon is not 100 % off once", sub.id);
    return { skip: "coupon_invalid" };
  }
  const claim = await appDb().proWaitlist.updateMany({
    where: { id: row.id, bonusAppliedAt: null, forfeitedAt: null },
    data: { bonusAppliedAt: new Date(), bonusPaidUntil: paidUntil ? new Date(paidUntil * 1000) : null },
  });
  if (!claim.count) return { skip: "already" };
  try {
    const updated = await stripe.subscriptions.update(sub.id, { discounts: [{ coupon }], metadata }, { idempotencyKey: `soji555_bonus_${row.id}_${sub.id}` });
    return { applied: "coupon", sub: updated };
  } catch (e) {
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
 * Round 3: the free month's ledger entry is removed under the per-subscription lock, so only its seconds come off and invite
 * days granted before or after it stay; cancel_at follows. Coupon mode: the unused coupon is removed. Once the paid period is
 * over nothing changes. Idempotent; returns the updated subscription, or null when there was nothing to undo.
 */
export async function revokeFounderBonus(sub: Stripe.Subscription, stripe: Pick<Stripe, "subscriptions">, reason: "cancel" | "refund", now = new Date()): Promise<Stripe.Subscription | null> {
  const kind = sub.metadata?.founderBonus;
  const seatId = sub.metadata?.founderSeatId && sub.metadata.founderSeatId !== "none" ? sub.metadata.founderSeatId : null;
  const markRow = () =>
    seatId ? appDb().proWaitlist.updateMany({ where: { id: seatId, bonusAppliedAt: { not: null }, bonusRemovedAt: null }, data: { bonusRemovedAt: new Date() } }) : null;
  const { removeExtension } = await import("./subscription-extensions");
  const ledger = seatId ? await appDb().subscriptionExtension.findUnique({ where: { kind_ref: { kind: "BONUS", ref: seatId } } }) : null;
  if (kind === "removed") {
    // Already removed on Stripe: make sure the ledger and the row agree (a retry after a partial failure).
    if (ledger && !ledger.removedAt) await removeExtension(stripe as never, sub.id, { kind: "BONUS", ref: seatId!, metadata: { founderBonus: "removed", founderBonusRemoved: sub.metadata?.founderBonusRemoved ?? "cancel" } });
    await markRow();
    return null;
  }
  if (kind !== "month" && kind !== "year") return null;
  const paidUntil = Number(sub.metadata?.founderBonusPaidUntil);
  if (!Number.isFinite(paidUntil) || paidUntil <= 0 || now.getTime() >= paidUntil * 1000) return null;
  if (!["active", "trialing", "past_due"].includes(sub.status)) return null;
  if (reason === "cancel" && !sub.cancel_at_period_end && !sub.cancel_at) return null;
  const metadata = { founderBonus: "removed", founderBonusRemoved: reason };
  let updated: Stripe.Subscription;
  if (ledger) {
    await removeExtension(stripe as never, sub.id, { kind: "BONUS", ref: seatId!, metadata });
    updated = await stripe.subscriptions.retrieve(sub.id);
  } else if (!sub.trial_end || sub.trial_end <= paidUntil) {
    // Coupon mode: no ledger entry, only the unused coupon to remove.
    updated = await stripe.subscriptions.update(sub.id, { discounts: "", metadata }, { idempotencyKey: `soji555_revoke_${sub.id}_${paidUntil}` });
  } else {
    // A bonus applied before the ledger existed (local rows from earlier rounds): one calendar month on the paid date.
    const target = Math.max(paidUntil, (subscriptionEnd(sub) ?? paidUntil) - (addMonth(paidUntil) - paidUntil));
    updated = await stripe.subscriptions.update(sub.id, { trial_end: target, proration_behavior: "none", metadata, ...(sub.cancel_at && sub.cancel_at > target ? { cancel_at: target } : {}) }, { idempotencyKey: `soji555_revoke_${sub.id}_${target}` });
  }
  // Round 2 (R2-I2): the list row says so too (bonusAppliedAt stays, so the bonus can never be applied again). Undoing the cancel
  // later does not give it back (Lead decision 02/12, DECISIONS.md, for Pedro to confirm).
  await markRow();
  console.info("[app] founder free month removed", sub.id, reason, sub.metadata?.accountId ?? "");
  return updated;
}

type RefundStripe = Pick<Stripe, "invoicePayments" | "invoices" | "subscriptions">;

/** The invoice and subscription a payment belonged to (both null for any other payment). */
export async function paymentSubscription(paymentIntent: string, stripe: RefundStripe): Promise<{ invoiceId: string | null; sub: Stripe.Subscription | null }> {
  const payments = await stripe.invoicePayments.list({ payment: { type: "payment_intent", payment_intent: paymentIntent }, limit: 1 });
  const inv = payments.data[0]?.invoice;
  const invoice = typeof inv === "string" ? await stripe.invoices.retrieve(inv) : inv && !("deleted" in inv && inv.deleted) ? (inv as Stripe.Invoice) : null;
  const subRef = invoice?.parent?.subscription_details?.subscription;
  if (!subRef) return { invoiceId: invoice?.id ?? null, sub: null };
  return { invoiceId: invoice?.id ?? null, sub: typeof subRef === "string" ? await stripe.subscriptions.retrieve(subRef) : subRef };
}

/** The subscription a refunded payment belonged to (through its invoice), or null for any other payment. */
export async function refundedSubscription(paymentIntent: string, stripe: RefundStripe): Promise<Stripe.Subscription | null> {
  return (await paymentSubscription(paymentIntent, stripe)).sub;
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
export async function appRefundWork(paymentIntent: string, stripe: RefundStripe, now = new Date(), full = true): Promise<(() => Promise<void>) | null> {
  const { invoiceId, sub } = await paymentSubscription(paymentIntent, stripe);
  const { isAppSubscription, syncSubscription } = await import("./billing-sync");
  if (!sub || !isAppSubscription(sub)) return null;
  return async () => {
    // The founder free month follows a full refund only (D4); a partial refund leaves it.
    if (full) {
      const changed = await revokeFounderBonus(sub, stripe, "refund", now);
      if (changed) await syncSubscription(changed);
    }
    // Invites (spec 2026-12-07; round 2, Pedro 07/12): ANY refund, partial or full, of an invited friend's first invoice
    // within 14 days voids an unused month.
    const { inviteInvoiceReversed } = await import("./invites/service");
    await inviteInvoiceReversed(invoiceId, "refunded", stripe as unknown as import("./subscription-extensions").ExtStripe, now);
  };
}

/**
 * `charge.dispute.created` for a SOJI Pro subscription payment (invites spec 2026-12-07): the work that voids an invited
 * friend's unused month when the disputed payment is their first invoice and within 14 days, or null for any other payment.
 */
export async function appDisputeWork(paymentIntent: string, stripe: RefundStripe, now = new Date()): Promise<(() => Promise<void>) | null> {
  // QA L5: a dispute only matters here when an invited friend's first invoice could still be voided (paid in the last 14 days,
  // not voided). Without such a row nothing is asked of Stripe, so a Stripe error can never turn an irrelevant dispute into a
  // 500 and a retry storm. With one, a Stripe error stays a 500 (Stripe retries; the row is relevant).
  const { INVITE_VOID_DAYS } = await import("./invites/rules");
  const open = await appDb().proReferral.findMany({
    where: { invoiceRef: { not: null }, voidedAt: null, status: { in: ["REWARDED", "DEFERRED"] }, paidAt: { gte: new Date(now.getTime() - INVITE_VOID_DAYS * DAY_MS) } },
    select: { invoiceRef: true },
  });
  const candidates = new Set(open.map((r) => r.invoiceRef!));
  if (!candidates.size) return null;
  const { invoiceId, sub } = await paymentSubscription(paymentIntent, stripe);
  const { isAppSubscription } = await import("./billing-sync");
  if (!sub || !isAppSubscription(sub) || !invoiceId || !candidates.has(invoiceId)) return null;
  return async () => {
    const { inviteInvoiceReversed } = await import("./invites/service");
    await inviteInvoiceReversed(invoiceId, "disputed", stripe as unknown as import("./subscription-extensions").ExtStripe, now);
  };
}

export type BonusPhase = "paid" | "free" | "invite" | "removed" | null;
export type ExtensionInfo = {
  /** The extended cycle of the current subscription, from the ledger (never inferred from Stripe's "trialing"). */
  segments: { kind: "BONUS" | "INVITE"; from: number; to: number }[];
  paidEnd: number | null;
  /** Invite days in the current cycle. */
  inviteDays: number;
  /** The founder free month was taken back. */
  bonusRemoved: boolean;
};

/**
 * Where a paying subscription is when the founder free month and/or invite days moved its renewal (APP-555 r3).
 * Only the extension ledger and the founder row decide; Stripe's "trialing" alone never makes a free month.
 *   "free":    inside the founder free month segment.                                  MRR 0 €.
 *   "invite":  inside an invite-days segment.                                          MRR 0 €.
 *   "paid":    the paid period, followed by the free month or invite days.             MRR full price.
 *   "removed": the free month was taken back; the rest of the paid period is a normal paid period. MRR full price.
 * Decision (r3, confirmed by the owner): invite days count 0 € in the MRR only while they run, like the free month.
 */
export function billingPhase(i: { status: string | null | undefined; now?: Date } & ExtensionInfo): BonusPhase {
  const now = Math.floor((i.now ?? new Date()).getTime() / 1000);
  const seg = i.segments.find((x) => now >= x.from && now < x.to);
  if (seg) return seg.kind === "BONUS" ? "free" : "invite";
  if (i.paidEnd != null && now < i.paidEnd && (i.segments.length || i.bonusRemoved)) return i.segments.some((x) => x.kind === "BONUS") ? "paid" : i.bonusRemoved ? "removed" : "paid";
  return null;
}

/** Ledger cycle + founder row per account, for the account's current subscription and its current end (BillingState). */
export async function extensionInfoFor(accounts: { id: string; email: string; subscriptionId?: string | null; periodEnd?: Date | null }[]): Promise<Map<string, ExtensionInfo>> {
  const out = new Map<string, ExtensionInfo>();
  if (!accounts.length) return out;
  const { extensionsFor, cycleOf, segmentsOf } = await import("./subscription-extensions");
  const [ledger, rows] = await Promise.all([
    extensionsFor(accounts.map((a) => a.id)),
    appDb().proWaitlist.findMany({
      where: { bonusRemovedAt: { not: null }, OR: [{ accountId: { in: accounts.map((a) => a.id) } }, { accountId: null, email: { in: accounts.map((a) => a.email.trim().toLowerCase()) } }] },
      select: { accountId: true, email: true },
    }),
  ]);
  for (const a of accounts) {
    const removed = rows.some((r) => r.accountId === a.id || (!r.accountId && r.email === a.email.trim().toLowerCase()));
    // Round 3: labels and MRR count only extensions Stripe confirmed (APPLIED); PENDING and VOID never show.
    const ext = (ledger.get(a.id) ?? []).filter((r) => (r.status ?? "APPLIED") === "APPLIED" && (!a.subscriptionId || (r as { subscriptionId?: string }).subscriptionId === a.subscriptionId));
    if (!ext.length && !removed) continue;
    const end = a.periodEnd ? Math.floor(a.periodEnd.getTime() / 1000) : null;
    const c = end ? cycleOf(end, ext) : { paidEnd: null as number | null, active: [] as typeof ext };
    const segments = c.paidEnd != null ? segmentsOf({ paidEnd: c.paidEnd, active: c.active }) : [];
    const inviteDays = Math.round(segments.filter((x) => x.kind === "INVITE").reduce((n, x) => n + (x.to - x.from), 0) / 86_400);
    out.set(a.id, { segments, paidEnd: segments.length || removed ? c.paidEnd : null, inviteDays, bonusRemoved: removed });
  }
  return out;
}

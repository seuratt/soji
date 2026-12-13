import { afterStripeCommit, appDb, stripeTransaction } from "@/lib/app/db";
import type Stripe from "stripe";
import { asPlan } from "./account";
import { appLocale, appPath } from "./copy";
import { intlLocale } from "./money";
import { notify } from "./notifications";
import { BILLING_MAIL_COPY } from "./copy-billing-mail";
import { periodEnd, planFromSubscription, subEventFor } from "./billing";
import { appProductId } from "./stripe-app";
import { seatTransaction } from "./seats";
import { founderRowFor } from "@/lib/pro/waitlist";
import { getAppStripe } from "@/lib/app/stripe-app";
import { sendTransactional } from "@/lib/mail/transactional";
import { renderAppEmail } from "@/lib/mail/layout";
import { absoluteUrl } from "@/lib/site";
import { markBillingUnconfirmed, recordInvoiceState, recordSubscriptionState, type InvoiceShape, type SubShape } from "./billing-state";

/**
 * Stripe → account (APP-041). The webhook is the source of truth for the plan; every handler is idempotent (it sets the state
 * the subscription is in, it does not toggle). The account is found by subscription id, then customer id, then the account id
 * we put in the subscription's metadata at checkout.
 */
const idOf = (x: string | { id: string } | null | undefined) => (typeof x === "string" ? x : (x?.id ?? null));

/** True when the subscription is for SOJI Pro (and not some other product on the same Stripe account). */
export function isAppSubscription(sub: Stripe.Subscription) {
  if (sub.metadata?.kind === "app") return true;
  const product = appProductId();
  return !!product && sub.items.data.some((i) => idOf(i.price.product as string | { id: string }) === product);
}

export async function findAccount(sub: Stripe.Subscription) {
  const customer = idOf(sub.customer as string | { id: string });
  return (
    (await appDb().academyLearner.findFirst({ where: { stripeSubId: sub.id } })) ??
    (customer ? await appDb().academyLearner.findFirst({ where: { stripeCustomerId: customer } }) : null) ??
    (sub.metadata?.accountId ? await appDb().academyLearner.findUnique({ where: { id: sub.metadata.accountId } }) : null)
  );
}

async function tell(acc: { id: string; email: string; locale: string; deletedAt: Date | null }, kind: "paid" | "failed" | "canceled" | "ended", until: Date | null) {
  if (acc.deletedAt) return;
  const l = appLocale(acc.locale);
  const m = BILLING_MAIL_COPY[l][kind];
  const date = until ? new Intl.DateTimeFormat(intlLocale(l), { day: "numeric", month: "long", year: "numeric" }).format(until) : "";
  const href = appPath(l, kind === "paid" ? "" : "/billing");
  const notification = notify(acc.id, "BILLING", m.notify.replace("{date}", date), { href });
  if (stripeTransaction()) await notification;
  else await notification.catch(() => undefined);
  const { html, text } = renderAppEmail({ locale: l, heading: m.heading, body: m.body.replace("{date}", date), button: { label: m.button, href: absoluteUrl(href) } });
  await afterStripeCommit(() => sendTransactional({ to: acc.email, subject: m.subject, html, text, tag: `billing_${kind}`, locale: l }).catch(() => undefined));
}

/** Applies a subscription's current state to the account. Returns false when it is not a SOJI Pro subscription. */
export async function syncSubscription(sub: Stripe.Subscription, confirmedCheckoutRef?: string, sourceAt = new Date()): Promise<boolean> {
  if (!isAppSubscription(sub)) return false;
  const acc = await findAccount(sub);
  if (!acc) {
    console.warn("[app] stripe subscription without account", sub.id);
    return true;
  }
  if (acc.deletedAt) return true;
  if (acc.stripeSubId && acc.stripeSubId !== sub.id) return true;
  const managedRef = sub.metadata?.checkoutRef;
  if (managedRef && acc.stripeSubId !== sub.id &&
      (managedRef !== confirmedCheckoutRef || acc.checkoutRef !== managedRef)) return true;
  // APP-138: an event older than the state already recorded (out of order) changes neither the projection nor the plan.
  if (!(await recordSubscriptionState(acc.id, sub as unknown as SubShape, sourceAt))) return true;
  const before = asPlan(acc.plan);
  const end = periodEnd(sub as unknown as Parameters<typeof periodEnd>[0]);
  const after = planFromSubscription({ status: sub.status, cancel_at_period_end: sub.cancel_at_period_end, current_period_end: end, cancel_at: sub.cancel_at });
  const until = end ? new Date(end * 1000) : null;
  // Pro+ (spec 2026-11-18 §10): the tier follows the subscription's price.
  const { plusPriceId } = await import("./plus");
  const plus = plusPriceId();
  const tier = plus && sub.items.data.some((i) => i.price.id === plus) ? "PRO_PLUS" : "PRO";
  const startingCheckout = !!managedRef && acc.checkoutRef === managedRef && managedRef === confirmedCheckoutRef;
  if (startingCheckout && after !== "ACTIVE" && after !== "CANCELED_UNTIL_END") return false;
  const data = {
    tier,
    plan: after,
    stripeSubId: after === "FREE" && sub.status === "canceled" ? null : sub.id,
    stripeCustomerId: idOf(sub.customer as string | { id: string }) ?? acc.stripeCustomerId,
    currentPeriodEnd: until,
    // Onda C: Stripe's pause_collection is the source of the pause; it clears when the pause is lifted or ends.
    pausedUntil: sub.pause_collection?.resumes_at ? new Date(sub.pause_collection.resumes_at * 1000) : null,
    ...(after !== "FREE" ? { trialEndsAt: null, trialUsedAt: acc.trialUsedAt ?? new Date(), waitlistAt: null } : {}),
    ...(startingCheckout ? { checkoutRef: null, checkoutSessionId: null, checkoutReviewAt: null } : {}),
  };
  if (sub.status === "canceled" && ((sub.metadata?.founderSeatId && sub.metadata.founderSeatId !== "none") || /^[12]$/.test(sub.metadata?.group ?? ""))) {
    const ended = await seatTransaction(async (tx, now) => {
      const changed = await tx.academyLearner.updateMany({
        where: { id: acc.id, stripeSubId: sub.id, deletedAt: null }, data,
      });
      if (!changed.count) return false;
      const reservation = await founderRowFor(acc, tx);
      // A managed return at the open group price has an explicit "none" founderSeatId.
      // Legacy checkouts only recorded the group, so also require a prior conversion.
      const originalSeat = reservation && (sub.metadata.founderSeatId === reservation.id ||
        (sub.metadata.founderSeatId === undefined && reservation.convertedAt && String(reservation.wave) === sub.metadata.group));
      if (originalSeat) await tx.proWaitlist.updateMany({
        where: { id: reservation.id, accountId: reservation.accountId, forfeitedAt: null },
        data: { forfeitedAt: now },
      });
      return true;
    });
    if (!ended) return true;
  } else if (startingCheckout) {
    const changed = await appDb().academyLearner.updateMany({ where: { id: acc.id, deletedAt: null, checkoutRef: managedRef }, data });
    if (!changed.count) return false;
  } else {
    await appDb().academyLearner.update({ where: { id: acc.id }, data });
  }
  const ev = subEventFor(before, after);
  if (ev) {
    await appDb().subEvent.create({ data: { accountId: acc.id, type: ev, stripeRef: sub.id, meta: { status: sub.status } } });
    if (ev === "SUBSCRIBED") {
      await tell(acc, "paid", until);
      // Founder list: mark the e-mail as converted (admin → SOJI Pro founder list).
      try {
        const founder = await founderRowFor(acc);
        if (founder) await appDb().proWaitlist.updateMany({
          where: { id: founder.id, accountId: founder.accountId, convertedAt: null },
          data: { convertedAt: new Date() },
        });
      } catch {
        if (stripeTransaction()) throw new Error("Could not record founder conversion");
      }
    }
    else if (ev === "CANCELED") await tell(acc, "canceled", until);
    else if (ev === "ENDED" && before !== "TRIAL") await tell(acc, "ended", null);
  }
  return true;
}

/** checkout.session.completed for SOJI Pro: link the customer and subscription, then sync from Stripe. */
export async function handleAppCheckout(s: Stripe.Checkout.Session) {
  const accountId = s.client_reference_id || s.metadata?.accountId;
  // One-off pack (spec 2026-11-18 §11): credits once the payment is in.
  // Onda B · 7-day pass: Pro for 7 days once the payment is in, no renewal.
  if (s.mode === "payment" && s.metadata?.pass === "7d") {
    if (accountId && s.payment_status === "paid") {
      const [{ grantPass }, { PASS_DAYS }] = await Promise.all([import("./pro-grant"), import("@/lib/pro/onda-b")]);
      const r = await grantPass(accountId, s.id, PASS_DAYS);
      if (r === "subscription") console.error("[app] pass paid while a subscription runs: refund by hand", s.id);
    }
    return;
  }
  if (s.mode === "payment" && s.metadata?.pack) {
    if (accountId && s.payment_status === "paid") {
      const { grantPack } = await import("./plus");
      await grantPack(accountId, s.metadata.pack, s.id);
    }
    return;
  }
  const subId = idOf(s.subscription as string | { id: string } | null);
  const customer = idOf(s.customer as string | { id: string } | null);
  if (!accountId || !subId || s.payment_status === "unpaid") return false;
  const stripe = getAppStripe();
  if (!stripe) return false;
  const ref = s.metadata?.checkoutRef;
  if (ref) {
    const acc = await appDb().academyLearner.findUnique({ where: { id: accountId } });
    if (!acc || acc.deletedAt) return false;
    if (acc.stripeSubId === subId && acc.checkoutRef !== ref) return true;
    if (acc.checkoutRef !== ref || acc.checkoutSessionId !== s.id) return false;
    const sub = await stripe.subscriptions.retrieve(subId);
    if (sub.metadata?.checkoutRef !== ref || sub.metadata?.accountId !== accountId) return false;
    return syncSubscription(sub, ref);
  }
  await appDb().academyLearner.update({ where: { id: accountId }, data: { stripeSubId: subId, ...(customer ? { stripeCustomerId: customer } : {}) } });
  return syncSubscription(await stripe.subscriptions.retrieve(subId));
}

/** invoice.paid / invoice.payment_failed: history, the "update your card" message, and a resync of the plan. */
export async function handleAppInvoice(inv: Stripe.Invoice, paid: boolean, sourceAt = new Date()) {
  const subId = idOf((inv as unknown as { subscription?: string | { id: string } | null }).subscription ?? inv.parent?.subscription_details?.subscription ?? null);
  if (!subId) return;
  const stripe = getAppStripe();
  if (!stripe) return;
  let sub: Stripe.Subscription;
  try {
    sub = await stripe.subscriptions.retrieve(subId);
  } catch (error) {
    // APP-138: keep the last known state, flagged "por confirmar"; the webhook answers 500 and Stripe retries.
    const customer = idOf(inv.customer as string | { id: string } | null);
    const acc = (await appDb().academyLearner.findFirst({ where: { stripeSubId: subId } })) ??
      (customer ? await appDb().academyLearner.findFirst({ where: { stripeCustomerId: customer } }) : null);
    if (acc) await markBillingUnconfirmed(acc.id, `subscription retrieve failed (${invoiceEvent(paid)})`);
    throw error;
  }
  if (!isAppSubscription(sub)) return;
  const acc = await findAccount(sub);
  let payment: import("./invites/service").PaymentSignals | null = null;
  if (acc && (!sub.metadata?.checkoutRef || acc.stripeSubId === sub.id || (paid && acc.checkoutRef === sub.metadata.checkoutRef))) {
    // One history row per invoice outcome and attempt, even if Stripe sends the same fact in another event.
    const type = paid ? "PAID" : "PAYMENT_FAILED";
    const seen = inv.id ? await appDb().subEvent.findMany({ where: { accountId: acc.id, type, stripeRef: inv.id }, select: { meta: true } }) : [];
    const repeated = seen.some((row) => paid || (row.meta as { attempt?: number } | null)?.attempt === inv.attempt_count);
    // Invites round 2 (Pedro 07/12): the hashed card fingerprint and customer of a paid invoice, kept on the PAID row (inviter
    // side) and on the friend's invite (friend side), so a friend paying like the inviter or another friend does not count.
    if (paid && !payment) {
      const { invitesOn, invoicePaymentSignals } = await import("./invites/service");
      if (await invitesOn()) payment = await invoicePaymentSignals(inv, stripe);
    }
    if (!repeated) {
      await appDb().subEvent.create({ data: { accountId: acc.id, type, amountCents: paid ? inv.amount_paid : inv.amount_due, stripeRef: inv.id ?? null, meta: { invoice: true, attempt: inv.attempt_count, ...(payment ? { card: payment.card, customer: payment.customer } : {}) } } });
      if (!paid && inv.attempt_count <= 1) await tell(acc, "failed", null);
    }
    await recordInvoiceState(acc.id, inv as unknown as InvoiceShape, paid, sourceAt);
    // APP-555 (D4/D5): the group-1 free month, on the first paid invoice only.
    if (paid && inv.billing_reason === "subscription_create") {
      const { applyFounderBonus } = await import("./founder-bonus");
      const bonus = await applyFounderBonus(inv, sub, stripe, acc, sourceAt);
      if ("applied" in bonus) sub = bonus.sub;
    }
  }
  // The subscription was just read from Stripe: it is the freshest state there is.
  await syncSubscription(sub, undefined, new Date());
  // Invites (spec 2026-12-07), after the plan is synced: an invited friend's first paid invoice earns their inviter 1 month
  // (decided in this transaction); kept months go onto paying subscriptions after the commit. Live only (app_invites + billing).
  if (paid && acc && (!sub.metadata?.checkoutRef || acc.stripeSubId === sub.id || acc.checkoutRef === sub.metadata.checkoutRef)) {
    const { inviteInvoicePaid } = await import("./invites/service");
    const paidAt = inv.status_transitions?.paid_at ? new Date(inv.status_transitions.paid_at * 1000) : sourceAt;
    await inviteInvoicePaid(acc.id, { id: inv.id, amountPaid: inv.amount_paid, paidAt, payment }, stripe as unknown as import("./subscription-extensions").ExtStripe);
  }
}

const invoiceEvent = (paid: boolean) => (paid ? "invoice.paid" : "invoice.payment_failed");

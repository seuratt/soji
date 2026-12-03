import type Stripe from "stripe";
import { asPlan } from "./account";
import { periodEnd, planFromSubscription } from "./billing";
import { findAccount, isAppSubscription, syncSubscription } from "./billing-sync";
import { appDb } from "./db";
import { getAppStripe } from "./stripe-app";

/**
 * APP-138 · Stripe ↔ account reconciliation. Lists every SOJI Pro subscription in Stripe and compares it with the accounts:
 * subscriptions nobody owns, accounts pointing at a subscription Stripe no longer has, plans that disagree with Stripe and
 * projections flagged unconfirmed. Report only, unless `resync` is set: then each disagreeing subscription goes through the
 * normal webhook sync (idempotent), never a direct write.
 */
export type ReconcileReport = {
  checked: number;
  unmatched: { subscriptionId: string; status: string }[];
  missingInStripe: { accountId: string; subscriptionId: string }[];
  planMismatch: { accountId: string; subscriptionId: string; stored: string; stripe: string }[];
  unconfirmed: string[];
  resynced: number;
};

export async function reconcileAppSubscriptions(opts: { resync?: boolean; stripe?: Pick<Stripe, "subscriptions"> | null } = {}): Promise<ReconcileReport | null> {
  const stripe = opts.stripe === undefined ? getAppStripe() : opts.stripe;
  if (!stripe) return null;
  const report: ReconcileReport = { checked: 0, unmatched: [], missingInStripe: [], planMismatch: [], unconfirmed: [], resynced: 0 };
  const seen = new Set<string>();
  for await (const sub of stripe.subscriptions.list({ status: "all", limit: 100 })) {
    if (!isAppSubscription(sub)) continue;
    report.checked++;
    seen.add(sub.id);
    const acc = await findAccount(sub);
    if (!acc || acc.deletedAt) {
      if (sub.status !== "canceled" && sub.status !== "incomplete_expired") report.unmatched.push({ subscriptionId: sub.id, status: sub.status });
      continue;
    }
    if (acc.stripeSubId && acc.stripeSubId !== sub.id) continue; // an older subscription of the same customer
    const expected = planFromSubscription({ status: sub.status, cancel_at_period_end: sub.cancel_at_period_end, current_period_end: periodEnd(sub as never), cancel_at: sub.cancel_at });
    const stored = asPlan(acc.plan);
    if (acc.stripeSubId === sub.id && stored !== expected) {
      report.planMismatch.push({ accountId: acc.id, subscriptionId: sub.id, stored, stripe: expected });
      if (opts.resync && await syncSubscription(sub)) report.resynced++;
    }
  }
  const linked = await appDb().academyLearner.findMany({ where: { deletedAt: null, stripeSubId: { not: null } }, select: { id: true, stripeSubId: true } });
  for (const a of linked) if (!seen.has(a.stripeSubId!)) report.missingInStripe.push({ accountId: a.id, subscriptionId: a.stripeSubId! });
  report.unconfirmed = (await appDb().billingState.findMany({ where: { syncState: "UNCONFIRMED" }, select: { accountId: true } })).map((r) => r.accountId);
  return report;
}

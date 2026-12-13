import { appDb } from "@/lib/app/db";
import type Stripe from "stripe";
import { getAppStripe } from "@/lib/app/stripe-app";
import { handleAppCheckout } from "./billing-sync";

export type PendingCheckout = {
  id: string;
  checkoutRef: string | null;
  checkoutSessionId: string | null;
  checkoutReviewAt: Date | null;
};

type Result = { kind: "open"; url: string } | { kind: "pending" | "paid" | "released" };

export async function releaseCheckout(accountId: string, ref: string) {
  await appDb().academyLearner.updateMany({
    where: { id: accountId, checkoutRef: ref },
    data: { checkoutRef: null, checkoutSessionId: null, checkoutReviewAt: null },
  });
}

/** Stripe arbitrates between an open session and a completed payment. Keep the hold if Stripe can't answer. */
export async function reconcileCheckout(acc: PendingCheckout, stripe: Stripe, now: Date, resume = false, deadlinePassed = false, interval?: "month" | "year" | "quarter"): Promise<Result> {
  if (!acc.checkoutRef) return { kind: "released" };
  const due = !!acc.checkoutReviewAt && acc.checkoutReviewAt <= now;
  if (!acc.checkoutSessionId) {
    if (!due) return { kind: "pending" };
    // No URL was ever returned to the user for this attempt.
    await releaseCheckout(acc.id, acc.checkoutRef);
    return { kind: "released" };
  }
  if (!due && !resume && !deadlinePassed) return { kind: "pending" };

  let session = await stripe.checkout.sessions.retrieve(acc.checkoutSessionId);
  if (session.status === "open" && (due || deadlinePassed || (interval && session.metadata?.interval !== interval))) {
    try {
      session = await stripe.checkout.sessions.expire(session.id);
    } catch {
      // A customer can finish while the expire request is in flight.
      session = await stripe.checkout.sessions.retrieve(session.id);
    }
  }
  if (session.status === "expired") {
    await releaseCheckout(acc.id, acc.checkoutRef);
    return { kind: "released" };
  }
  if (session.status === "complete" && session.payment_status !== "unpaid" && await handleAppCheckout(session)) {
    return { kind: "paid" };
  }
  if (due && session.status === "complete" && session.subscription) {
    const subId = typeof session.subscription === "string" ? session.subscription : session.subscription.id;
    const subscription = await stripe.subscriptions.retrieve(subId);
    if (subscription.status === "canceled" || subscription.status === "incomplete_expired") {
      await releaseCheckout(acc.id, acc.checkoutRef);
      return { kind: "released" };
    }
  }
  if (session.status === "open" && !due && !deadlinePassed && (!interval || session.metadata?.interval === interval) && session.url) return { kind: "open", url: session.url };
  return { kind: "pending" };
}

export async function reconcileDueCheckouts(now: Date) {
  const stripe = getAppStripe();
  if (!stripe) return;
  const pending = await appDb().academyLearner.findMany({
    where: { deletedAt: null, checkoutRef: { not: null }, checkoutReviewAt: { lte: now } },
    select: { id: true, checkoutRef: true, checkoutSessionId: true, checkoutReviewAt: true },
    orderBy: { checkoutReviewAt: "asc" },
    take: 50,
  });
  for (const acc of pending) {
    try {
      const result = await reconcileCheckout(acc, stripe, now);
      if (result.kind === "pending") {
        await appDb().academyLearner.updateMany({
          where: { id: acc.id, checkoutRef: acc.checkoutRef, checkoutReviewAt: acc.checkoutReviewAt },
          data: { checkoutReviewAt: new Date(now.getTime() + 10 * 60_000) },
        });
      }
    } catch (err) {
      console.error("[app] checkout reconciliation failed", err instanceof Error ? err.message : err);
    }
  }
}

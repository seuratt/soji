import type Stripe from "stripe";
import { prisma } from "@/lib/prisma";
import { transition } from "./events";
import { sendNewRequestNotice, sendReceiptEmail } from "./emails";
import { getStripe } from "./stripe";

const DAY = 86_400_000;

/** Marks the request as paid and puts it in the analysis queue. Idempotent: a second call finds it already paid. */
export async function markPaid(session: Stripe.Checkout.Session) {
  const id = session.client_reference_id ?? session.metadata?.cvReviewId;
  if (!id) return;
  const row = await prisma.cvReview.findUnique({ where: { id } });
  if (!row || row.paidAt) return;
  const now = new Date();
  const pi = typeof session.payment_intent === "string" ? session.payment_intent : session.payment_intent?.id ?? null;
  const moved = await transition(id, ["FREE_READY", "DELIVERED_FREE_AI", "VERIFIED"], "QUEUED_PAID", "paid", {
    paidAt: now,
    amountCents: session.amount_total ?? row.amountCents,
    currency: session.currency ?? "eur",
    stripePaymentIntent: pi,
    stripeSessionId: session.id,
    tier: session.metadata?.level === "2" ? 2 : 1,
    priority: 10,
    // the text must still be here when the analysis runs
    purgeAfter: new Date(now.getTime() + 14 * DAY),
  });
  if (!moved) return;
  if (session.metadata?.level === "2") void import("./pack").then((m) => m.buildPack(id)).catch(() => {});
  await sendReceiptEmail({ email: row.email, reportLocale: row.reportLocale, token: row.token }).catch((e) => console.error("cv receipt email failed", e instanceof Error ? e.message : e));
  await sendNewRequestNotice({ id: row.id, targetField: row.targetField, reportLocale: row.reportLocale }).catch(() => {});
}

/**
 * Back from Stripe Checkout: ask Stripe whether the session is paid and mark the request. The webhook does the same
 * (markPaid is idempotent), so a late or misconfigured webhook never leaves a paying customer without a queued order.
 */
export async function confirmCheckoutSession(sessionId: string, token: string) {
  const stripe = getStripe();
  if (!stripe || !/^cs_[A-Za-z0-9_]{10,200}$/.test(sessionId)) return;
  try {
    const s = await stripe.checkout.sessions.retrieve(sessionId);
    const id = s.client_reference_id ?? s.metadata?.cvReviewId;
    if (s.payment_status !== "paid" || !id) return;
    const row = await prisma.cvReview.findUnique({ where: { id }, select: { token: true } });
    if (row?.token !== token) return; // the session must belong to this result page
    await markPaid(s);
  } catch (e) {
    console.error("cv checkout confirm failed", e instanceof Error ? e.message : e);
  }
}

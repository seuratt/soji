import { prisma } from "@/lib/prisma";
import { getStripe } from "./stripe";
import { transition } from "./events";
import { sendRefundEmail } from "./emails";

/**
 * Full refund of a paid request through Stripe, then status REFUNDED and an apology email.
 * Safe to call twice: a request that already has `refundedAt` is left alone.
 */
export async function refundCv(id: string, reason: string) {
  const r = await prisma.cvReview.findUnique({ where: { id } });
  if (!r || !r.paidAt || r.refundedAt) return false;
  if (r.stripePaymentIntent) {
    const stripe = getStripe();
    if (!stripe) throw new Error("Stripe not configured: refund must be made by hand");
    try {
      await stripe.refunds.create({ payment_intent: r.stripePaymentIntent, reason: "requested_by_customer", metadata: { cvReviewId: r.id } }, { idempotencyKey: `cv-refund-${r.id}` });
    } catch (e) {
      // Already refunded in the dashboard is fine; anything else bubbles up.
      const code = (e as { code?: string }).code;
      if (code !== "charge_already_refunded") throw e;
    }
  }
  await prisma.cvReview.update({ where: { id }, data: { refundedAt: new Date(), failReason: r.failReason ?? reason.slice(0, 200) } });
  await transition(id, ["QUEUED_PAID", "ANALYZING_PAID", "REVIEW_PENDING_PAID", "DELIVERED_PAID", "FAILED"], "REFUNDED", reason);
  await sendRefundEmail({ email: r.email, reportLocale: r.reportLocale, token: r.token }).catch((e) => console.error("cv refund email failed", e instanceof Error ? e.message : e));
  return true;
}

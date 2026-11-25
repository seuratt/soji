import type Stripe from "stripe";
import { prisma } from "@/lib/prisma";

/** Whether an event touches App/Academy data (subscriptions and their invoices, App or Academy checkouts, their refunds). */
export async function appRelated(event: Stripe.Event, stripe: Pick<Stripe, "checkout">) {
  if (event.type.startsWith("customer.subscription.") || event.type.startsWith("invoice.")) return true;
  const object = event.data.object as { metadata?: Record<string, string> | null; payment_intent?: string | { id: string } | null };
  if (object.metadata?.kind === "app" || object.metadata?.kind === "academy") return true;
  if (event.type.startsWith("charge.")) {
    const pi = typeof object.payment_intent === "string" ? object.payment_intent : object.payment_intent?.id;
    if (!pi || await prisma.cvReview.findFirst({ where: { stripePaymentIntent: pi }, select: { id: true } })) return false;
    const sessions = await stripe.checkout.sessions.list({ payment_intent: pi, limit: 1 }).catch(() => null);
    const kind = sessions?.data[0]?.metadata?.kind;
    return kind === "app" || kind === "academy";
  }
  return false;
}

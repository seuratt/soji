import { NextResponse } from "next/server";
import type Stripe from "stripe";
import { recordPostgresStripeEvent, stripeTransaction, usingAppPostgres } from "@/lib/app/db";
import { prisma } from "@/lib/prisma";
import { getStripe } from "@/lib/cv/stripe";
import { transition } from "@/lib/cv/events";
import { markPaid } from "@/lib/cv/mark-paid";
import { finishAcademyPaid, finishAcademyRefunded, markAcademyPaid, markAcademyRefunded } from "@/lib/academy/payments";
import { releaseCheckout } from "@/lib/app/checkout-reconcile";
import { handleAppCheckout, handleAppInvoice, isAppSubscription, syncSubscription } from "@/lib/app/billing-sync";
import { readMaintenance } from "@/lib/app/maintenance";
import { appRelated } from "@/lib/app/stripe-event-scope";


export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const stripe = getStripe();
  const secret = process.env.STRIPE_WEBHOOK_SECRET;
  const sig = req.headers.get("stripe-signature");
  if (!stripe || !secret || !sig) return new NextResponse(null, { status: 400 });

  const raw = await req.text(); // the signature covers the raw body
  let event: Stripe.Event;
  try {
    event = stripe.webhooks.constructEvent(raw, sig, secret);
  } catch {
    return new NextResponse(null, { status: 400 });
  }

  // Maintenance (cutover/rollback): App/Academy events wait. Stripe retries them for days, so they land in the database that
  // holds the App once maintenance ends. Public-site payments (CV Review) keep flowing.
  if ((await readMaintenance()).on && await appRelated(event, stripe)) {
    return NextResponse.json({ retry: "maintenance" }, { status: 503 });
  }

  const apply = async () => {
    switch (event.type) {
      case "checkout.session.completed":
      case "checkout.session.async_payment_succeeded": {
        const s = event.data.object as Stripe.Checkout.Session;
        if (s.metadata?.kind === "app") {
          const applied = await handleAppCheckout(s);
          if (stripeTransaction() && s.metadata.checkoutRef && s.payment_status !== "unpaid" && applied === false) {
            throw new Error("Paid checkout not yet applied");
          }
        } else if (s.metadata?.kind === "academy") await markAcademyPaid(s);
        else if (s.payment_status === "paid") await markPaid(s);
        break;
      }
      case "checkout.session.expired":
      case "checkout.session.async_payment_failed": {
        const s = event.data.object as Stripe.Checkout.Session;
        if (s.metadata?.kind === "app" && s.metadata.checkoutRef && s.metadata.accountId) {
          await releaseCheckout(s.metadata.accountId, s.metadata.checkoutRef);
        }
        // Onda C: an expired App checkout (subscription or pass) gets one recovery e-mail an hour later (once per account).
        if (event.type === "checkout.session.expired" && s.metadata?.kind === "app" && s.metadata.accountId) {
          await (await import("@/lib/app/onda-c-mail")).noteAbandonedCheckout(s.metadata.accountId);
        }
        break;
      }
      case "charge.refunded": {
        const c = event.data.object as Stripe.Charge;
        const pi = typeof c.payment_intent === "string" ? c.payment_intent : c.payment_intent?.id;
        // Invites round 2 (Pedro 07/12): a partial refund also reaches the SOJI Pro work (it only voids an invite month);
        // CV Review, Academy and the founder free month still act on a full refund only.
        if (pi && (c.refunded || (c.amount_refunded ?? 0) > 0)) {
          const row = await prisma.cvReview.findFirst({ where: { stripePaymentIntent: pi } });
          if (row) {
            if (c.refunded && !row.refundedAt) {
              await prisma.cvReview.update({ where: { id: row.id }, data: { refundedAt: new Date() } });
              await transition(row.id, ["QUEUED_PAID", "ANALYZING_PAID", "REVIEW_PENDING_PAID", "DELIVERED_PAID", "FAILED"], "REFUNDED", "refunded in Stripe");
            }
          } else {
            // Not a CV Review payment: maybe a SOJI Academy one (the Checkout Session names the learner).
            const sessions = await stripe.checkout.sessions.list({ payment_intent: pi, limit: 1 });
            const s0 = sessions.data[0];
            if (s0?.metadata?.kind === "academy" && s0.client_reference_id) { if (c.refunded) await markAcademyRefunded(s0.client_reference_id); }
            // Onda B: a fully refunded 7-day pass takes its Pro days back.
            else if (s0?.metadata?.kind === "app" && s0.metadata.pass === "7d") { if (c.refunded) await (await import("@/lib/app/pro-grant")).refundPass(s0.id); }
            // APP-555 (D4): a refund inside the paid first month takes the founder free month back.
            else if (!s0) {
              const { appRefundWork } = await import("@/lib/app/founder-bonus");
              const work = await appRefundWork(pi, stripe, new Date(event.created * 1000), c.refunded);
              if (work) await work();
            }
          }
        }
        break;
      }
      case "charge.dispute.created": {
        const d = event.data.object as Stripe.Dispute;
        const pi = typeof d.payment_intent === "string" ? d.payment_intent : d.payment_intent?.id;
        const row = pi ? await prisma.cvReview.findFirst({ where: { stripePaymentIntent: pi }, select: { id: true } }) : null;
        if (row) await prisma.cvEvent.create({ data: { cvId: row.id, to: "DISPUTE", note: "dispute opened in Stripe" } });
        // Invites (spec 2026-12-07): a disputed SOJI Pro first invoice of an invited friend voids an unused month.
        else if (pi) {
          const { appDisputeWork } = await import("@/lib/app/founder-bonus");
          const work = await appDisputeWork(pi, stripe, new Date(event.created * 1000));
          if (work) await work();
        }
        break;
      }
      // SOJI Pro subscription (APP-041): the subscription itself is the source of truth for the plan.
      case "customer.subscription.created":
      case "customer.subscription.updated":
      case "customer.subscription.deleted": {
        const sub = event.data.object as Stripe.Subscription;
        // APP-555 (D4): cancelling inside the paid first month takes the founder free month back.
        if (event.type === "customer.subscription.updated" && (sub.metadata?.founderBonus === "month" || sub.metadata?.founderBonus === "year")) {
          const { revokeFounderBonus } = await import("@/lib/app/founder-bonus");
          const changed = await revokeFounderBonus(await stripe.subscriptions.retrieve(sub.id), stripe, "cancel");
          if (changed) {
            await syncSubscription(changed);
            break;
          }
        }
        // APP-138: a retrieved subscription is current; an event payload is as old as the event.
        if (sub.metadata?.checkoutRef) await syncSubscription(await stripe.subscriptions.retrieve(sub.id));
        else await syncSubscription(sub, undefined, new Date(event.created * 1000));
        break;
      }
      case "invoice.paid":
      case "invoice.payment_failed":
        await handleAppInvoice(event.data.object as Stripe.Invoice, event.type === "invoice.paid", new Date(event.created * 1000));
        break;
      default:
        break;
    }
  };

  // Local app events and their database changes share one PostgreSQL commit.
  // Payments for public CV Review remain on the existing MySQL path.
  try {
    if (usingAppPostgres()) {
      // Live events reach the PostgreSQL backend only after the cutover switch (APP_DB_PROD_ALLOWED=1).
      if (event.livemode && process.env.APP_DB_PROD_ALLOWED !== "1") return new NextResponse(null, { status: 400 });
      const object = event.data.object;
      if ((event.type === "checkout.session.completed" || event.type === "checkout.session.async_payment_succeeded") &&
          "metadata" in object && object.metadata?.kind === "academy") {
        const session = object as Stripe.Checkout.Session;
        const result = await recordPostgresStripeEvent(event, async () => { await markAcademyPaid(session); });
        await finishAcademyPaid(session);
        return NextResponse.json(result === "duplicate" ? { ok: true, duplicate: true } : { ok: true });
      }
      if (event.type === "charge.refunded") {
        const charge = object as Stripe.Charge;
        const pi = typeof charge.payment_intent === "string" ? charge.payment_intent : charge.payment_intent?.id;
        const anyRefund = charge.refunded || (charge.amount_refunded ?? 0) > 0;
        if (pi && anyRefund && !(await prisma.cvReview.findFirst({ where: { stripePaymentIntent: pi }, select: { id: true } }))) {
          const sessions = await stripe.checkout.sessions.list({ payment_intent: pi, limit: 1 });
          const purchase = sessions.data[0];
          if (purchase?.metadata?.kind === "academy" && purchase.client_reference_id && charge.refunded) {
            const id = purchase.client_reference_id;
            const result = await recordPostgresStripeEvent(event, () => markAcademyRefunded(id));
            await finishAcademyRefunded(id);
            return NextResponse.json(result === "duplicate" ? { ok: true, duplicate: true } : { ok: true });
          }
          // Onda B: a fully refunded 7-day pass takes its Pro days back (refundPass runs in its own App transaction).
          if (purchase?.metadata?.kind === "app" && purchase.metadata.pass === "7d" && charge.refunded) {
            const id = purchase.id;
            const result = await recordPostgresStripeEvent(event, async () => { await (await import("@/lib/app/pro-grant")).refundPass(id); });
            return NextResponse.json(result === "duplicate" ? { ok: true, duplicate: true } : { ok: true });
          }
          // APP-555 (D4, round 2): a refunded SOJI Pro subscription payment, same work as the MySQL path, in the App transaction.
          if (!purchase) {
            const { appRefundWork } = await import("@/lib/app/founder-bonus");
            const work = await appRefundWork(pi, stripe, new Date(event.created * 1000), charge.refunded);
            if (work) {
              const result = await recordPostgresStripeEvent(event, work);
              return NextResponse.json(result === "duplicate" ? { ok: true, duplicate: true } : { ok: true });
            }
          }
        }
      }
      // Invites (spec 2026-12-07): a dispute of a SOJI Pro subscription payment, in the App transaction (same work as MySQL).
      if (event.type === "charge.dispute.created") {
        const dispute = object as Stripe.Dispute;
        const pi = typeof dispute.payment_intent === "string" ? dispute.payment_intent : dispute.payment_intent?.id;
        if (pi && !(await prisma.cvReview.findFirst({ where: { stripePaymentIntent: pi }, select: { id: true } }))) {
          const { appDisputeWork } = await import("@/lib/app/founder-bonus");
          const work = await appDisputeWork(pi, stripe, new Date(event.created * 1000));
          if (work) {
            const result = await recordPostgresStripeEvent(event, work);
            return NextResponse.json(result === "duplicate" ? { ok: true, duplicate: true } : { ok: true });
          }
        }
      }
      let app = "metadata" in object && object.metadata?.kind === "app";
      if (event.type.startsWith("customer.subscription.")) app = isAppSubscription(object as Stripe.Subscription);
      if (event.type === "invoice.paid" || event.type === "invoice.payment_failed") {
        const invoice = object as Stripe.Invoice;
        const sub = (invoice as unknown as { subscription?: string | Stripe.Subscription }).subscription ?? invoice.parent?.subscription_details?.subscription;
        if (sub) app = isAppSubscription(typeof sub === "string" ? await stripe.subscriptions.retrieve(sub) : sub);
      }
      if (app) {
        const result = await recordPostgresStripeEvent(event, apply);
        return NextResponse.json(result === "duplicate" ? { ok: true, duplicate: true } : { ok: true });
      }
    }
  } catch (e) {
    console.error("Stripe PostgreSQL event failed", event.type, e instanceof Error ? e.message : e);
    return new NextResponse(null, { status: 500 });
  }

  try {
    await prisma.stripeEvent.create({ data: { id: event.id, type: event.type } });
  } catch (err) {
    if ((err as { code?: string }).code !== "P2002") return new NextResponse(null, { status: 500 });
    return NextResponse.json({ ok: true, duplicate: true });
  }
  try {
    await apply();
  } catch (e) {
    await prisma.stripeEvent.delete({ where: { id: event.id } }).catch(() => {});
    console.error("stripe webhook failed", event.type, e instanceof Error ? e.message : e);
    return new NextResponse(null, { status: 500 });
  }
  return NextResponse.json({ ok: true });
}

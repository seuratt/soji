/** Local testing only: sends a correctly signed checkout.session.completed to the local webhook, as Stripe would. */
import Stripe from "stripe";

async function main() {
  const [id, sessionSuffix = "1", type = "checkout.session.completed"] = process.argv.slice(2);
  const secret = process.env.STRIPE_WEBHOOK_SECRET!;
  const stripe = new Stripe("sk_test_localfake");
  const event = {
    id: `evt_local_${sessionSuffix}_${type}`,
    object: "event",
    type,
    data: { object: { id: `cs_test_local_${sessionSuffix}`, object: "checkout.session", client_reference_id: id, payment_status: "paid", amount_total: 500, currency: "eur", payment_intent: `pi_local_${sessionSuffix}` } },
  };
  const payload = JSON.stringify(event);
  const header = stripe.webhooks.generateTestHeaderString({ payload, secret });
  const res = await fetch("http://localhost:3000/api/webhooks/stripe", { method: "POST", headers: { "stripe-signature": header, "content-type": "application/json" }, body: payload });
  console.log(res.status, await res.text());
}
main();

import Stripe from "stripe";

/**
 * APP-138/139/147 · Sandbox fixtures for SOJI Pro. Refuses any key that is not a test key. Idempotent: prices are found by
 * lookup_key. Prints the product id to put in STRIPE_APP_PRODUCT for local runs. Nothing here touches live Stripe.
 */
const key = process.env.STRIPE_SECRET_KEY ?? "";
if (!/^(sk|rk)_test_/.test(key)) throw new Error("Test-mode Stripe key only");
const stripe = new Stripe(key);

const GROUPS = [
  { name: "founder1", month: 1900, year: 19000 }, { name: "founder2", month: 2400, year: 24000 }, { name: "normal", month: 2900, year: 29000 },
  { name: "founder1-regional", month: 900, year: 9000 }, { name: "normal-regional", month: 1400, year: 14000 },
];

async function main() {
  const existing = await stripe.products.search({ query: "metadata['soji']:'pro-sandbox'" });
  const product = existing.data[0] ?? await stripe.products.create({ name: "SOJI Pro (sandbox)", metadata: { soji: "pro-sandbox" } });
  for (const g of GROUPS) {
    for (const [interval, amount] of [["month", g.month], ["year", g.year]] as const) {
      const lookup = `soji_pro_${g.name}_${interval}`;
      const found = await stripe.prices.list({ lookup_keys: [lookup], limit: 1 });
      if (!found.data.length) await stripe.prices.create({ product: product.id, currency: "eur", unit_amount: amount, recurring: { interval }, lookup_key: lookup });
    }
  }
  console.log(JSON.stringify({ product: product.id }));
}

main().catch((e) => { console.error(e instanceof Error ? e.message : e); process.exit(1); });

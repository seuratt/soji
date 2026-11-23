import Stripe from "stripe";

let client: Stripe | null = null;

/** Null when STRIPE_SECRET_KEY is missing: the product then stays on "coming soon" and nothing breaks. */
export function getStripe(): Stripe | null {
  const key = process.env.STRIPE_SECRET_KEY;
  if (!key) return null;
  client ??= new Stripe(key, { maxNetworkRetries: 2, timeout: 20_000 });
  return client;
}

export const stripeConfigured = () => !!process.env.STRIPE_SECRET_KEY;
export const stripeTestMode = () => /^(sk|rk)_test_/.test(process.env.STRIPE_SECRET_KEY ?? "");

/** Products created in the Stripe dashboard, one set per mode. Checkout links to them when it can; amounts still come from the server. */
export const STRIPE_PRODUCTS = {
  live: { 1: "prod_VWu25xMckAoXKf", 2: "prod_VWu42Rq7Jq8rqp" },
  test: { 1: "prod_VWzwCE8RGAOfX1", 2: "prod_VWzwKEg3zCxLd6" },
} as const;
export const stripeProduct = (level: 1 | 2) => STRIPE_PRODUCTS[stripeTestMode() ? "test" : "live"][level];

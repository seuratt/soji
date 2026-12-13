import type Stripe from "stripe";
import { getStripe, stripeTestMode } from "@/lib/cv/stripe";
import { usingAppPostgres } from "./db";
import { getAppSettings } from "./settings";
import { PRO_NORMAL, type Price } from "@/lib/pro/waves";

/**
 * SOJI Pro in Stripe (APP-004/040). The product is fixed per mode; its recurring EUR prices are read from Stripe and cached.
 * Each price group (src/lib/pro/waves.ts) is matched by amount, so the founder prices stay separate from the normal one. STRIPE_APP_PRODUCT overrides the product (sandbox tests).
 */
export const APP_PRODUCT = { live: "prod_VcBFPioSlqq5eR", test: "" } as const;
export const appProductId = () => process.env.STRIPE_APP_PRODUCT || APP_PRODUCT[stripeTestMode() ? "test" : "live"];

/** Live Stripe on the PostgreSQL backend only after the cutover switch; before it, PostgreSQL runs are tests with a test key. */
export const getAppStripe = () => usingAppPostgres() && !stripeTestMode() && process.env.APP_DB_PROD_ALLOWED !== "1" ? null : getStripe();

export type AppPrices = { month: Stripe.Price | null; year: Stripe.Price | null; quarter?: Stripe.Price | null };
let cache: { at: number; product: string; list: Stripe.Price[] } | null = null;
const TTL = 10 * 60_000;

/**
 * Billing-portal configuration per price group (live), so a subscriber can switch monthly ↔ yearly only inside their own group
 * and the founder price is never lost or swapped (spec SOJI Pro promo §3). Keyed by monthly amount in cents.
 */
export const PORTAL_CONFIG_BY_MONTH: Record<number, string> = {
  1900: "bpc_1Uaz1mICNTyIz6eAkrE13uPq",
  2400: "bpc_1Ub1MCICNTyIz6eAzYZZPu0t",
  2900: "bpc_1Ub1MGICNTyIz6eAF9hK1doK",
  // Regional (50%), owner decision 2026-11-13
  900: "bpc_1UbFNOICNTyIz6eAlE7X4KDe",
  1200: "bpc_1UbFNTICNTyIz6eAzM30sh50",
  1400: "bpc_1UbFNWICNTyIz6eA8mtwbxfT",
};
/** Yearly amount → the monthly amount of the same group (to pick the portal configuration from a subscription's price). */
export const MONTH_OF_YEAR: Record<number, number> = { 19000: 1900, 24000: 2400, 29000: 2900, 9000: 900, 12000: 1200, 14000: 1400 };
/** Onda B quarter (every 3 months) → the monthly amount of the same group, for the portal configuration. */
export const MONTH_OF_QUARTER: Record<number, number> = { 4500: 1900 };

/** The portal configuration's monthly key of a subscription price (monthly, quarterly or yearly). */
export function portalMonthOf(p: { unit_amount: number | null; recurring?: { interval?: string; interval_count?: number } | null } | null | undefined): number | null {
  if (!p || p.unit_amount == null) return null;
  if (p.recurring?.interval === "year") return MONTH_OF_YEAR[p.unit_amount] ?? null;
  if (p.recurring?.interval === "month" && (p.recurring.interval_count ?? 1) === 3) return MONTH_OF_QUARTER[p.unit_amount] ?? null;
  return p.unit_amount;
}

async function activePrices(): Promise<Stripe.Price[]> {
  const stripe = getAppStripe();
  const product = appProductId();
  if (!stripe || !product) return [];
  if (cache && cache.product === product && Date.now() - cache.at < TTL) return cache.list;
  const res = await stripe.prices.list({ product, active: true, type: "recurring", limit: 50 });
  // Monthly and yearly (interval_count 1) and the Onda B quarter (every 3 months).
  const list = res.data.filter((p) => (p.recurring?.interval_count === 1 || (p.recurring?.interval === "month" && p.recurring?.interval_count === 3)) && p.currency === "eur");
  cache = { at: Date.now(), product, list };
  return list;
}

/** Pure: the active prices whose amounts match the person's group (founders 19/190, group 2 24/240, normal 29/290). */
export function pickPrices(list: Pick<Stripe.Price, "unit_amount" | "recurring" | "created">[], want: Price & { quarter?: number }): AppPrices {
  const pick = (interval: "month" | "year", cents: number, count = 1) =>
    (list.filter((p) => p.recurring?.interval === interval && (p.recurring?.interval_count ?? 1) === count && p.unit_amount === cents).sort((a, b) => b.created - a.created)[0] as Stripe.Price | undefined) ?? null;
  return { month: pick("month", want.month), year: pick("year", want.year), ...(want.quarter ? { quarter: pick("month", want.quarter, 3) } : {}) };
}

let passCache: { at: number; product: string; price: Stripe.Price | null } | null = null;
/** Onda B · the one-time price of the 7-day pass on the SOJI Pro product, matched by amount (like the subscription prices). */
export async function getPassPrice(cents: number): Promise<Stripe.Price | null> {
  const stripe = getAppStripe();
  const product = appProductId();
  if (!stripe || !product) return null;
  if (passCache && passCache.product === product && Date.now() - passCache.at < TTL && passCache.price?.unit_amount === cents) return passCache.price;
  const res = await stripe.prices.list({ product, active: true, type: "one_time", limit: 20 });
  const price = res.data.filter((p) => p.currency === "eur" && p.unit_amount === cents).sort((a, b) => b.created - a.created)[0] ?? null;
  passCache = { at: Date.now(), product, price };
  return price;
}

/** The Stripe prices for a given group price (amounts in cents). */
export async function getAppPrices(want: Price & { quarter?: number } = PRO_NORMAL): Promise<AppPrices> {
  return pickPrices(await activePrices(), want);
}

/** Checkout can open: flag on, Stripe key set, and the monthly price of this group exists. */
export async function billingReady(want: Price & { quarter?: number } = PRO_NORMAL): Promise<{ ready: boolean; prices: AppPrices }> {
  if (!(await getAppSettings()).billingEnabled || !getAppStripe()) return { ready: false, prices: { month: null, year: null } };
  const prices = await getAppPrices(want).catch(() => ({ month: null, year: null }));
  return { ready: !!prices.month, prices };
}

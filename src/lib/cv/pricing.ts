/**
 * Price rules (spec 18.1, D-18, D-21). Amounts are decided here, on the server, never by the browser.
 * Fixed prices. The only reduced price is campaign SOJICV (lib/cv/campaign.ts): the struck base price, the price with the code and the condition always appear together,
 * and the discount exists only when the code is applied and validated on the server. No invented reference prices, no countdowns.
 * `cv_pricing` (AppSetting JSON) example: {"tier1":{"standard":900,"low":500},"tier2":{"standard":1500,"low":800},"upgrade":{"standard":600,"low":300}}
 */
export type Band = { standard: number; low: number };
export type CvPricing = { tier1: Band; tier2: Band; upgrade: Band };
/** 1 = CV Rebuild, 2 = CV Rebuild + Market Match, "upgrade" = the difference from 1 to 2. */
export type Product = 1 | 2 | "upgrade";

export const DEFAULT_PRICING: CvPricing = {
  tier1: { standard: 900, low: 500 },
  tier2: { standard: 1500, low: 800 },
  upgrade: { standard: 600, low: 300 },
};

export function parsePricing(raw: string | null): CvPricing {
  if (!raw) return DEFAULT_PRICING;
  try {
    const j = JSON.parse(raw) as Partial<Record<keyof CvPricing, Partial<Band>>>;
    const num = (v: unknown, d: number) => (typeof v === "number" && Number.isInteger(v) && v >= 100 && v <= 100_000 ? v : d);
    const band = (k: keyof CvPricing): Band => ({ standard: num(j[k]?.standard, DEFAULT_PRICING[k].standard), low: num(j[k]?.low, DEFAULT_PRICING[k].low) });
    return { tier1: band("tier1"), tier2: band("tier2"), upgrade: band("upgrade") };
  } catch {
    return DEFAULT_PRICING;
  }
}

export type EffectivePrice = { amountCents: number; tier: "STANDARD" | "LOW"; product: Product };

export function effectivePrice(tier: string, pricing: CvPricing, product: Product = 1): EffectivePrice {
  const band = pricing[product === 1 ? "tier1" : product === 2 ? "tier2" : "upgrade"];
  const low = tier === "LOW";
  return { amountCents: low ? band.low : band.standard, tier: low ? "LOW" : "STANDARD", product };
}

/** "€9" everywhere, with no space, whatever the page language (designer doc §7.2: one consistent price format). */
// eslint-disable-next-line @typescript-eslint/no-unused-vars -- callers still pass the page language
export const formatEur = (cents: number, _locale = "en") =>
  new Intl.NumberFormat("en-IE", { style: "currency", currency: "EUR", minimumFractionDigits: cents % 100 === 0 ? 0 : 2 }).format(cents / 100);

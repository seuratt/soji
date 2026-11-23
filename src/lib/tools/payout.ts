/**
 * Ways to get paid compared (spec 2026-11-18 §9). Order is always by what the person keeps (never by commission). Fees come
 * from each provider's official pages, with the date they were read; Wise's conversion fee is read live from its public price
 * endpoint (the one its calculator uses) and falls back to the stored value. Affiliate links, when set, are disclosed.
 */

export type Provider = "wise" | "payoneer" | "paypal";
export const PAYOUT_CURRENCIES = ["EUR", "GBP", "BRL", "INR", "PHP", "MXN", "NGN", "PLN"] as const;
export type PayoutCurrency = (typeof PAYOUT_CURRENCIES)[number];

type Static = {
  /** Lowest and highest % lost converting USD to the person's currency and withdrawing, as published. */
  pct: [number, number];
  /** Fixed fee in USD per withdrawal/receipt, as published. */
  fixedUsd: number;
  notes: string[];
  source: string;
  checked: string;
  /** Set when there is an affiliate programme link (shown with a disclosure). */
  affiliateUrl?: string;
  url: string;
};

export const PAYOUT_DATA: Record<Provider, Static> = {
  wise: {
    // Fallback only: the live fee replaces it. Receiving USD by ACH is free; by wire 6.11 USD (wise.com/us/pricing/receive, read 2026-11-18).
    pct: [0.29, 0.65],
    fixedUsd: 0,
    notes: ["achFree", "midRate"],
    source: "https://wise.com/us/pricing/receive",
    checked: "2026-11-18",
    url: "https://wise.com",
  },
  payoneer: {
    // payoneer.com/about/pricing (read 2026-11-18): withdrawing with currency conversion 1.2% – 4%; receiving from marketplaces varies;
    // receiving account in a non-local currency 1% (min 1 USD); annual fee 29.95 USD if < 6,000 USD received in 12 months.
    pct: [1.2, 4],
    fixedUsd: 0,
    notes: ["marketplaceVaries", "annualFee"],
    source: "https://www.payoneer.com/about/pricing/",
    checked: "2026-11-18",
    url: "https://www.payoneer.com",
  },
  paypal: {
    // paypal.com/us/digital-wallet/paypal-consumer-fees (last updated 2026-05-19, read 2026-11-18): currency conversion spread 3.00% –
    // 4.00% by transaction type. Other countries publish their own tables.
    pct: [3, 4],
    fixedUsd: 0,
    notes: ["countryTable"],
    source: "https://www.paypal.com/us/digital-wallet/paypal-consumer-fees",
    checked: "2026-11-18",
    url: "https://www.paypal.com",
  },
};

export type WiseLive = { pct: number; fixed: number; at: string } | null;

/** Live Wise fee for converting USD from a balance to `target` and sending it to a bank (null if unavailable). */
export async function wiseLive(target: PayoutCurrency, amount = 1000): Promise<WiseLive> {
  try {
    const r = await fetch(`https://wise.com/gateway/v1/price?sourceAmount=${amount}&sourceCurrency=USD&targetCurrency=${target}`, { next: { revalidate: 21_600 }, signal: AbortSignal.timeout(6000) });
    if (!r.ok) return null;
    const rows = (await r.json()) as { payInMethod: string; payOutMethod: string; total: number; flatFee?: number }[];
    const row = rows.find((x) => x.payInMethod === "BALANCE" && x.payOutMethod === "BANK_TRANSFER") ?? rows.find((x) => x.payInMethod === "BALANCE");
    if (!row || !(row.total >= 0)) return null;
    const fixed = row.flatFee ?? 0;
    return { pct: Math.round(((row.total - fixed) / amount) * 10_000) / 100, fixed, at: new Date().toISOString().slice(0, 10) };
  } catch {
    return null;
  }
}

export type PayoutRow = { provider: Provider; keepLow: number; keepHigh: number; costLow: number; costHigh: number; live: boolean };

/** What the person keeps (in USD, before the currency rate) from `amount` USD, best and worst published case, best first. */
export function comparePayouts(amount: number, wise: WiseLive): PayoutRow[] {
  if (!(amount > 0)) return [];
  const rows = (Object.keys(PAYOUT_DATA) as Provider[]).map((p) => {
    const d = PAYOUT_DATA[p];
    const [lo, hi] = p === "wise" && wise ? [wise.pct, wise.pct] : d.pct;
    const fixed = p === "wise" && wise ? wise.fixed : d.fixedUsd;
    const costLow = Math.round((amount * lo) / 100 * 100) / 100 + fixed;
    const costHigh = Math.round((amount * hi) / 100 * 100) / 100 + fixed;
    return { provider: p, costLow, costHigh, keepLow: Math.round((amount - costHigh) * 100) / 100, keepHigh: Math.round((amount - costLow) * 100) / 100, live: p === "wise" && !!wise };
  });
  // By the middle of the range of what is kept; ties keep the declared order.
  return rows.sort((a, b) => (b.keepLow + b.keepHigh) / 2 - (a.keepLow + a.keepHigh) / 2);
}

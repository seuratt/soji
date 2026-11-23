import type { Rates } from "./types";

/** Used only if the live feed is unreachable. Checked 2026-10-12. */
export const FALLBACK_RATES: Rates = {
  USD: 1, EUR: 0.8952, GBP: 0.7566, BRL: 4.9899, MXN: 18.2933, ARS: 1515.88, COP: 3198.1, CLP: 977.03, PEN: 3.4345, EGP: 52.6587, INR: 95.9069, CAD: 1.4274, NGN: 1331.28,
};

/** Local currency units per 1 USD, refreshed every 6 hours. Never throws. */
export async function getRates(): Promise<{ rates: Rates; live: boolean }> {
  try {
    const res = await fetch("https://open.er-api.com/v6/latest/USD", { next: { revalidate: 21600 } });
    if (!res.ok) throw new Error(String(res.status));
    const data = (await res.json()) as { result?: string; rates?: Rates };
    if (data.result !== "success" || !data.rates) throw new Error("bad payload");
    const rates: Rates = { ...FALLBACK_RATES };
    for (const k of Object.keys(FALLBACK_RATES)) if (typeof data.rates[k] === "number") rates[k] = data.rates[k];
    return { rates, live: true };
  } catch {
    return { rates: FALLBACK_RATES, live: false };
  }
}

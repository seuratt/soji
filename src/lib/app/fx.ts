/**
 * Exchange-rate history from the European Central Bank's public reference rates (APP-092), for the FX card and conversions with a date.
 * Source: https://www.ecb.europa.eu/stats/eurofxref/eurofxref-hist-90d.xml (EUR base, working days, updated ~16:00 CET).
 * Decision (DECISIONS 2026-11-10): fetched with Next's cache (12 h) instead of a new FxRate table — no write path, no cron,
 * and the public calculator keeps its own live feed (src/lib/tax/fx.ts). Never throws: no data → empty series.
 */
export type FxDay = { date: string; rates: Record<string, number> };
export type FxPoint = { date: string; rate: number };

/** Parses the ECB daily XML into days (newest first), EUR added as 1. */
export function parseEcbXml(xml: string): FxDay[] {
  const days: FxDay[] = [];
  const dayRe = /<Cube\s+time=['"](\d{4}-\d{2}-\d{2})['"]\s*>([\s\S]*?)<\/Cube>/g;
  for (const m of xml.matchAll(dayRe)) {
    const rates: Record<string, number> = { EUR: 1 };
    for (const r of m[2]!.matchAll(/currency=['"]([A-Z]{3})['"]\s+rate=['"]([\d.]+)['"]/g)) {
      const v = Number(r[2]);
      if (Number.isFinite(v) && v > 0) rates[r[1]!] = v;
    }
    days.push({ date: m[1]!, rates });
  }
  return days;
}

/** Series of `quote` per 1 `base`, oldest first, skipping days missing either currency. */
export function pairSeries(days: FxDay[], base: string, quote: string): FxPoint[] {
  return days
    .filter((d) => d.rates[base] && d.rates[quote])
    .map((d) => ({ date: d.date, rate: d.rates[quote]! / d.rates[base]! }))
    .sort((a, b) => a.date.localeCompare(b.date));
}

const URL = "https://www.ecb.europa.eu/stats/eurofxref/eurofxref-hist-90d.xml";

export async function getEcbHistory(): Promise<FxDay[]> {
  try {
    const res = await fetch(URL, { next: { revalidate: 43_200 } });
    if (!res.ok) return [];
    return parseEcbXml(await res.text());
  } catch {
    return [];
  }
}

/** Currencies offered in the app's FX card and converters (all published by the ECB). */
export const FX_CURRENCIES = ["USD", "EUR", "GBP", "BRL", "CAD", "AUD", "CHF", "INR", "MXN", "PLN", "SEK", "JPY"] as const;

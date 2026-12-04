import { COUNTRY_BY_CODE, defaultParams } from "@/lib/tax/countries";
import type { Rates, Regime } from "@/lib/tax/types";

/**
 * SOJI App calculator (spec §10, APP-090/091/092). Pure functions; the tax figures come from the same engine as the public
 * freelance calculator (src/lib/tax), as an estimate. Never tax advice: the screen always says so.
 * Rates are "local currency units per 1 USD" (src/lib/tax/fx.ts).
 */
export const WEEKS_PER_YEAR = 52;

/** Highest fee percentage the formulas count (platform, payment or transfer fee). The inputs refuse more (calc-input.ts). */
export const FEE_MAX_PCT = 30;

/** amount in `from` → `to`, through USD. Unknown currency → null (never a guess). */
export function convert(amount: number, from: string, to: string, rates: Rates): number | null {
  if (from === to) return amount;
  const f = rates[from];
  const t = rates[to];
  if (!f || !t) return null;
  return (amount / f) * t;
}

export function regimeFor(country: string, regimeId?: string): Regime | null {
  const c = COUNTRY_BY_CODE.get(country);
  if (!c) return null;
  return c.regimes.find((r) => r.id === regimeId) ?? c.regimes[0] ?? null;
}

/** Annual taxes and contributions for a gross annual income in the country's currency (0 when the country is not modelled). */
export function annualTax(grossLocal: number, regime: Regime | null): number {
  if (!regime || grossLocal <= 0) return 0;
  const COST = new Set(["expenses", "accounting", "retirement"]);
  return regime.compute(grossLocal, defaultParams(regime)).lines.filter((l) => !COST.has(l.id)).reduce((s, l) => s + l.amount, 0);
}

export type TargetInput = {
  /** Wanted take-home per month, in `currency`. */
  netMonthly: number;
  hoursPerWeek: number;
  vacationWeeks: number;
  /** Monthly costs (internet, equipment, software…), in `currency`. */
  expensesMonthly: number;
  /** Payment platform fee, percent of what you are paid (0–FEE_MAX_PCT). */
  feePct: number;
  /** ISO-2 country for the tax estimate; unmodelled countries get no tax line. */
  country: string;
  regimeId?: string;
  currency: string;
};

export type TargetResult = {
  hoursPerYear: number;
  grossYear: number;
  taxYear: number;
  feesYear: number;
  expensesYear: number;
  /** Minimum gross hourly rate, in `currency` and in USD. */
  hourly: number;
  hourlyUsd: number | null;
  taxModelled: boolean;
};

/**
 * Smallest gross annual income G with G − fees − tax(G) − expenses ≥ wanted net, found by bisection
 * (tax is monotonic in G for every modelled regime). Returns null when the inputs make no sense (0 hours).
 */
export function targetRate(i: TargetInput, rates: Rates): TargetResult | null {
  const weeks = WEEKS_PER_YEAR - Math.min(Math.max(i.vacationWeeks, 0), 51);
  const hoursPerYear = Math.max(0, i.hoursPerWeek) * weeks;
  if (hoursPerYear <= 0 || i.netMonthly < 0) return null;
  const fee = Math.min(Math.max(i.feePct, 0), FEE_MAX_PCT) / 100;
  const regime = regimeFor(i.country, i.regimeId);
  const countryCur = COUNTRY_BY_CODE.get(i.country)?.currency ?? i.currency;
  // Tax is computed in the country's currency; everything else stays in the user's currency.
  const taxIn = (g: number) => {
    if (!regime) return 0;
    const local = convert(g, i.currency, countryCur, rates);
    if (local == null) return 0;
    return convert(annualTax(local, regime), countryCur, i.currency, rates) ?? 0;
  };
  const want = i.netMonthly * 12;
  const expensesYear = Math.max(0, i.expensesMonthly) * 12;
  const net = (g: number) => g * (1 - fee) - taxIn(g) - expensesYear;
  let lo = 0;
  let hi = Math.max(1000, (want + expensesYear) * 4);
  for (let k = 0; k < 20 && net(hi) < want; k++) hi *= 2;
  for (let k = 0; k < 80; k++) {
    const mid = (lo + hi) / 2;
    if (net(mid) >= want) hi = mid;
    else lo = mid;
  }
  const grossYear = hi;
  const hourly = grossYear / hoursPerYear;
  return {
    hoursPerYear,
    grossYear,
    taxYear: taxIn(grossYear),
    feesYear: grossYear * fee,
    expensesYear,
    hourly,
    hourlyUsd: convert(hourly, i.currency, "USD", rates),
    taxModelled: !!regime,
  };
}

export type JobOffer = { id: string; label: string; rate: number; currency: string; hoursPerWeek: number; feePct: number; fixedFeeMonthly?: number };
export type JobComparison = { id: string; label: string; netHourly: number | null; netMonthly: number | null; rank: number };

/** Weeks in an average month (52 / 12). */
export const WEEKS_PER_MONTH = WEEKS_PER_YEAR / 12;

/** Net hourly (after the platform fee) and net monthly at the stated hours, in `base`, best first. Unknown currencies sort last. */
export function compareJobs(jobs: JobOffer[], base: string, rates: Rates): JobComparison[] {
  const rows = jobs.map((j) => {
    const fee = Math.min(Math.max(j.feePct, 0), FEE_MAX_PCT) / 100;
    const hourly = convert(j.rate * (1 - fee), j.currency, base, rates);
    const fixed = j.fixedFeeMonthly ? convert(j.fixedFeeMonthly, j.currency, base, rates) ?? 0 : 0;
    const monthly = hourly == null ? null : hourly * Math.max(0, j.hoursPerWeek) * WEEKS_PER_MONTH - fixed;
    return { id: j.id, label: j.label, netHourly: hourly, netMonthly: monthly };
  });
  const sorted = [...rows].sort((a, b) => (b.netHourly ?? -Infinity) - (a.netHourly ?? -Infinity));
  return sorted.map((r, i) => ({ ...r, rank: i + 1 }));
}

/** What arrives after a transfer: amount converted, minus a percent and a fixed fee (both in the source currency). */
export function afterTransfer(amount: number, from: string, to: string, rates: Rates, feePct: number, fixedFee: number) {
  const net = Math.max(0, amount * (1 - Math.min(Math.max(feePct, 0), FEE_MAX_PCT) / 100) - Math.max(0, fixedFee));
  const converted = convert(net, from, to, rates);
  return { netSource: net, received: converted };
}

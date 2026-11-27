/**
 * Minimum pay per kind of work (APP-546 C, Pedro 28/11: "uma por tipo de trabalho"). Each kind has the formats people
 * actually think in: a full-time job as a yearly or monthly gross salary, part-time and freelance per month or per day,
 * hourly projects per hour. "Prefiro não dizer" is a real answer (stored as "undisclosed", never compared).
 *
 * Used in Vagas (a role whose stated salary is below the minimum goes after the other fits, with a note) and in the job
 * panel. Only compared when the posting states the salary, in the same currency, and the periods convert exactly
 * (year ↔ month); a day or an hour is never turned into a month (no invented working days).
 */
import type { WorkType } from "./profile-wizard";

export const PAY_PERIODS = ["YEAR", "MONTH", "DAY", "HOUR"] as const;
export type PayPeriod = (typeof PAY_PERIODS)[number];
/** Currencies offered first (QA M5); any other ISO 4217 code is accepted through the search. */
export const PAY_CURRENCIES = ["EUR", "USD", "GBP", "BRL", "CHF", "CAD", "AUD", "PLN", "INR"] as const;
/** An ISO 4217 code ("EUR", "MXN"…). */
export type PayCurrency = string;
const FALLBACK_ISO = ["ARS", "CLP", "CNY", "COP", "CZK", "DKK", "HKD", "HUF", "IDR", "ILS", "JPY", "KES", "KRW", "MAD", "MXN", "MYR", "NGN", "NOK", "NZD", "PEN", "PHP", "RON", "SEK", "SGD", "THB", "TRY", "TWD", "UAH", "UYU", "VND", "ZAR", "AED", "SAR", "EGP", "PKR", "BDT", "LKR", "AOA", "MZN", "CVE"];
/** Every ISO 4217 code the runtime knows (Intl), the main ones first. */
export const ALL_CURRENCIES: readonly string[] = (() => {
  let iso: string[] = FALLBACK_ISO;
  try {
    const sv = (Intl as unknown as { supportedValuesOf?: (k: string) => string[] }).supportedValuesOf;
    if (sv) iso = sv("currency");
  } catch {
    /* older runtime: fallback list */
  }
  return [...PAY_CURRENCIES, ...[...new Set(iso)].filter((c) => /^[A-Z]{3}$/.test(c) && !(PAY_CURRENCIES as readonly string[]).includes(c)).sort()];
})();
const CURRENCY_SET = new Set(ALL_CURRENCIES);
/** Formats each kind of work can be stated in; the first is the default. */
export const PAY_FORMATS: Record<WorkType, readonly PayPeriod[]> = {
  fulltime: ["YEAR", "MONTH"],
  parttime: ["MONTH", "DAY"],
  // Freelancers often think per hour too (QA M3).
  contract: ["MONTH", "DAY", "HOUR"],
  hourly: ["HOUR"],
};
export const PAY_MAX = 10_000_000;

export type PayMin = { amount: number; period: PayPeriod; currency: PayCurrency } | "undisclosed";
export type MinPay = Partial<Record<WorkType, PayMin>>;

const WORK: readonly WorkType[] = ["fulltime", "parttime", "contract", "hourly"];
const isPeriod = (v: unknown): v is PayPeriod => typeof v === "string" && (PAY_PERIODS as readonly string[]).includes(v);
const isCurrency = (v: unknown): v is PayCurrency => typeof v === "string" && CURRENCY_SET.has(v);

/** One kind's answer, or null when it does not fit that kind's formats. */
export function asPayMin(kind: WorkType, v: unknown): PayMin | null {
  if (v === "undisclosed") return "undisclosed";
  if (!v || typeof v !== "object") return null;
  const o = v as { amount?: unknown; period?: unknown; currency?: unknown };
  // Cents are kept (QA M4: 12,50 €/h stays 12.5).
  const amount = typeof o.amount === "number" && Number.isFinite(o.amount) ? Math.round(o.amount * 100) / 100 : NaN;
  if (!(amount > 0 && amount <= PAY_MAX) || !isPeriod(o.period) || !PAY_FORMATS[kind].includes(o.period) || !isCurrency(o.currency)) return null;
  return { amount, period: o.period, currency: o.currency };
}

export function asMinPay(v: unknown): MinPay {
  if (!v || typeof v !== "object" || Array.isArray(v)) return {};
  const out: MinPay = {};
  for (const k of WORK) {
    const x = asPayMin(k, (v as Record<string, unknown>)[k]);
    if (x) out[k] = x;
  }
  return out;
}

/**
 * An amount typed by a person, in any usual format: "36000", "36 000", "36.000", "36,000", "12,5", "12.50",
 * "1.234,56", "1,234.56". A separator followed by exactly three digits (and nothing else after a single one) is a
 * thousands separator; otherwise it is the decimal mark. Null when it is not a number.
 */
export function parseAmount(raw: string): number | null {
  const t = raw.trim().replace(/[\s\u00a0\u202f']/g, "");
  if (!/^\d[\d.,]*$/.test(t)) return null;
  const lastDot = t.lastIndexOf("."), lastComma = t.lastIndexOf(",");
  let norm: string;
  if (lastDot >= 0 && lastComma >= 0) {
    const dec = lastDot > lastComma ? "." : ",";
    const thou = dec === "." ? "," : ".";
    if (t.split(thou).slice(1).some((g, i, arr) => (i < arr.length - 1 ? g.length !== 3 : g.split(dec)[0].length !== 3))) return null;
    norm = t.split(thou).join("").replace(dec, ".");
  } else if (lastDot >= 0 || lastComma >= 0) {
    const sep = lastDot >= 0 ? "." : ",";
    const parts = t.split(sep);
    // Several of the same separator: thousands, and every group after the first has three digits ("1.234.567").
    if (parts.length > 2 && parts.slice(1).some((g) => g.length !== 3)) return null;
    const thousands = parts.length > 2 || (parts[1]?.length === 3 && parts[0].length <= 3);
    norm = thousands ? parts.join("") : parts.join(".");
  } else norm = t;
  if ((norm.match(/\./g) ?? []).length > 1) return null;
  const n = Number(norm);
  if (!Number.isFinite(n)) return null;
  const dec = norm.split(".")[1];
  if (dec && dec.length > 2) return null;
  return n;
}

/** An amount in another period, only when the conversion is exact (year ↔ month); null otherwise. */
export function convertPeriod(amount: number, from: PayPeriod, to: PayPeriod): number | null {
  if (from === to) return amount;
  if (from === "YEAR" && to === "MONTH") return amount / 12;
  if (from === "MONTH" && to === "YEAR") return amount * 12;
  return null;
}

export type JobSalary = { min: number | null; max: number | null; period: string | null; currency: string } | null | undefined;

/**
 * Is the role's stated salary below the person's minimum for the kinds of work the role is? The top of the range is
 * compared (a range that reaches the minimum is not "below"). Below only when every kind the role and the person share
 * has a comparable minimum it falls short of; null when nothing can be compared honestly.
 */
export function payBelow(salary: JobSalary, roleKinds: WorkType[] | null | undefined, mins: MinPay): { kind: WorkType; min: Exclude<PayMin, "undisclosed">; top: number; period: PayPeriod } | null {
  if (!salary || !isPeriod(salary.period) || !roleKinds?.length) return null;
  const top = salary.max ?? salary.min;
  if (top == null || !(top > 0)) return null;
  let below: { kind: WorkType; min: Exclude<PayMin, "undisclosed">; top: number; period: PayPeriod } | null = null;
  for (const k of roleKinds) {
    const m = mins[k];
    if (!m || m === "undisclosed") continue;
    if (m.currency !== salary.currency.toUpperCase()) continue;
    const inMine = convertPeriod(top, salary.period, m.period);
    if (inMine == null) continue;
    if (inMine >= m.amount) return null;
    below ??= { kind: k, min: m, top: Math.round(inMine), period: m.period };
  }
  return below;
}

/** The hourly minimum in USD for the matching engine (`minHourlyUsd`); undefined when the hourly answer is not in USD. */
export function hourlyUsd(mins: MinPay): number | null | undefined {
  const h = mins.hourly;
  if (!h) return undefined;
  if (h === "undisclosed") return null;
  return h.currency === "USD" ? h.amount : undefined;
}

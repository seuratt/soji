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
export const PAY_CURRENCIES = ["EUR", "USD", "GBP", "BRL", "CHF", "PLN"] as const;
export type PayCurrency = (typeof PAY_CURRENCIES)[number];
/** Formats each kind of work can be stated in; the first is the default. */
export const PAY_FORMATS: Record<WorkType, readonly PayPeriod[]> = {
  fulltime: ["YEAR", "MONTH"],
  parttime: ["MONTH", "DAY"],
  contract: ["MONTH", "DAY"],
  hourly: ["HOUR"],
};
export const PAY_MAX = 10_000_000;

export type PayMin = { amount: number; period: PayPeriod; currency: PayCurrency } | "undisclosed";
export type MinPay = Partial<Record<WorkType, PayMin>>;

const WORK: readonly WorkType[] = ["fulltime", "parttime", "contract", "hourly"];
const isPeriod = (v: unknown): v is PayPeriod => typeof v === "string" && (PAY_PERIODS as readonly string[]).includes(v);
const isCurrency = (v: unknown): v is PayCurrency => typeof v === "string" && (PAY_CURRENCIES as readonly string[]).includes(v);

/** One kind's answer, or null when it does not fit that kind's formats. */
export function asPayMin(kind: WorkType, v: unknown): PayMin | null {
  if (v === "undisclosed") return "undisclosed";
  if (!v || typeof v !== "object") return null;
  const o = v as { amount?: unknown; period?: unknown; currency?: unknown };
  const amount = typeof o.amount === "number" && Number.isFinite(o.amount) ? Math.round(o.amount) : NaN;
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

import type { WorkType } from "./profile-wizard";
import type { PayMin } from "./wizard-pay";

/**
 * "Candidatura registada" (Pedro 2026-12-13, end-to-end test): after "Sim, candidatei-me" the person answers 4 one-tap
 * questions (where they may work, kind of work, minimum pay, time zone). One question per screen, chips only, every tap
 * saved, each one skippable. Pure helpers: which questions are still open, the pay ranges in the local currency and the
 * "Detetámos" line read from the CV/profile.
 */
export const DONE_QUESTIONS = ["where", "work", "pay", "tz"] as const;
export type DoneQuestion = (typeof DONE_QUESTIONS)[number];

export type DoneProfile = {
  country: string | null;
  workCountries: unknown;
  visaNeed: string | null;
  workTypes: unknown;
  minPay: unknown;
  tzRange: string | null;
};

const list = (v: unknown): string[] => (Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : []);

/** The questions with no answer yet, in order. An answered one is never asked again. */
export function openQuestions(p: DoneProfile | null): DoneQuestion[] {
  if (!p) return [...DONE_QUESTIONS];
  const work = list(p.workTypes);
  const pay = p.minPay && typeof p.minPay === "object" ? Object.keys(p.minPay as object) : [];
  return DONE_QUESTIONS.filter((q) =>
    q === "where" ? list(p.workCountries).length === 0 && !p.visaNeed : q === "work" ? work.length === 0 : q === "pay" ? !work.some((w) => pay.includes(w)) : !p.tzRange,
  );
}

const EURO = new Set(["PT", "ES", "FR", "DE", "IT", "IE", "NL", "BE", "AT", "FI", "GR", "LU", "SK", "SI", "EE", "LV", "LT", "MT", "CY", "HR"]);
const LOCAL: Record<string, string> = { GB: "GBP", BR: "BRL", CH: "CHF", CA: "CAD", AU: "AUD", PL: "PLN", IN: "INR", US: "USD" };

/** The person's currency (EUR in the euro area, a few others by country), USD when unknown. */
export function currencyFor(country: string | null | undefined): string {
  const c = (country ?? "").toUpperCase();
  return EURO.has(c) ? "EUR" : (LOCAL[c] ?? "USD");
}

/** Minimums per month (salaried kinds) or per hour (hourly), by currency; anything else uses USD values. */
const MONTH: Record<string, number[]> = { EUR: [1000, 1500, 2500, 4000], USD: [1500, 2500, 4000, 6000], GBP: [1200, 2000, 3500, 5000], BRL: [2500, 4000, 7000, 12000], CHF: [3000, 4500, 6500, 9000], CAD: [2500, 3500, 5000, 7000], AUD: [3000, 4000, 5500, 7500], PLN: [4500, 6500, 10000, 15000], INR: [30000, 60000, 120000, 250000] };
const HOUR: Record<string, number[]> = { EUR: [10, 15, 25, 40], USD: [12, 20, 30, 50], GBP: [10, 15, 25, 40], BRL: [20, 35, 60, 100], CHF: [25, 35, 50, 75], CAD: [18, 25, 35, 55], AUD: [25, 32, 45, 65], PLN: [30, 50, 80, 120], INR: [300, 600, 1200, 2500] };

/** Four "a partir de" chips for that kind of work, in the person's currency. */
export function payRanges(work: WorkType, currency: string): { amount: number; period: "MONTH" | "HOUR"; currency: string }[] {
  const hourly = work === "hourly";
  const table = hourly ? HOUR : MONTH;
  const cur = table[currency] ? currency : "USD";
  return table[cur].map((amount) => ({ amount, period: hourly ? "HOUR" : "MONTH", currency: cur }));
}

/** The answers one chip writes (the payload of saveWizardAnswers). */
export function whereAnswer(choice: "home" | "eu" | "visa", country: string | null): Record<string, unknown> {
  const home = (country ?? "").toUpperCase();
  if (choice === "eu") return { workCountries: ["EU"], visaNeed: null };
  if (choice === "visa") return { workCountries: home ? [home] : [], visaNeed: "sponsor" };
  return { workCountries: home ? [home] : [], visaNeed: null };
}
export function payAnswer(work: WorkType, pay: PayMin): Record<string, unknown> {
  return { minPay: { [work]: pay } };
}

/** "GMT+1" for an IANA zone at `now`, or null. */
export function gmtLabel(tz: string | null | undefined, now = new Date()): string | null {
  if (!tz) return null;
  try {
    const part = new Intl.DateTimeFormat("en-GB", { timeZone: tz, timeZoneName: "shortOffset" }).formatToParts(now).find((p) => p.type === "timeZoneName");
    return part?.value ?? null;
  } catch {
    return null;
  }
}

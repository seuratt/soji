import { COUNTRY_BY_CODE, defaultParams } from "@/lib/tax/countries";
import type { LineId } from "@/lib/tax/types";

/**
 * Pure helpers for the free tools and the app (spec docs/ESPECIFICACAO_FEATURES_LANCAMENTO_2026-11-18.md §4, §15).
 * Estimates only; never tax advice.
 */

/** Task pay → hourly: what a task that pays `pay` and takes `minutes` is worth per hour, and how it compares with a target. */
export function taskToHourly(pay: number, minutes: number, target?: number | null) {
  if (!(pay > 0) || !(minutes > 0)) return null;
  const hourly = (pay * 60) / minutes;
  const tasksPerHour = 60 / minutes;
  const vsTarget = target && target > 0 ? hourly / target - 1 : null;
  /** Fastest time per task that still reaches the target. */
  const minutesForTarget = target && target > 0 ? (pay * 60) / target : null;
  return { hourly, tasksPerHour, vsTarget, minutesForTarget };
}

/** Lines that are money to set aside for the state (accounting and expenses are not). */
const SET_ASIDE: ReadonlySet<LineId> = new Set(["incomeTax", "selfEmploymentTax", "socialSecurity", "healthInsurance", "pension", "retirement", "nationalInsurance", "stateTax", "provincialTax", "solidarity", "simplifiedTax", "localTax", "churchTax", "surcharge", "other"]);

export type VaultLine = { id: LineId; name?: string; percent: number };

/**
 * Tax vault suggestion from the freelance calculator (§4): the share of each payment to put aside, for a yearly income
 * (in the country's currency) under a regime with its default options. Percentages of gross, one decimal.
 */
export function vaultSuggestion(countryCode: string, annualGross: number, regimeId?: string): { lines: VaultLine[]; total: number; currency: string; taxYear: number; regime: string; source: { label: string; url: string } } | null {
  const country = COUNTRY_BY_CODE.get(countryCode);
  if (!country || !(annualGross > 0)) return null;
  const regime = country.regimes.find((r) => r.id === regimeId) ?? country.regimes[0];
  if (!regime) return null;
  const { lines } = regime.compute(annualGross, defaultParams(regime));
  const round1 = (x: number) => Math.round(x * 10) / 10;
  const out = lines.filter((l) => SET_ASIDE.has(l.id) && l.amount > 0).map((l) => ({ id: l.id, name: l.name, percent: round1((l.amount / annualGross) * 100) }));
  return { lines: out, total: round1(out.reduce((s, l) => s + l.percent, 0)), currency: country.currency, taxYear: country.taxYear, regime: regime.name, source: country.source };
}

/** What to put aside from one payment, line by line, given saved percentages. */
export function setAside(amount: number, lines: { name: string; percent: number }[]) {
  const parts = lines.filter((l) => l.percent > 0).map((l) => ({ name: l.name, amount: Math.round(amount * l.percent) / 100 }));
  const total = Math.round(parts.reduce((s, p) => s + p.amount, 0) * 100) / 100;
  return { parts, total, keep: Math.round((amount - total) * 100) / 100 };
}

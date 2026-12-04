import { FEE_MAX_PCT } from "./calc";
import { parseMoneyInput } from "./format";

/**
 * Rate calculator inputs (QA B-09, APP-532 B): every number is read in the account's language ("2.000,50" in pt/es,
 * "2,000.50" in en; "1e12" and "abc" are refused) and must sit inside a sensible range for its field.
 * Fee fields stop at FEE_MAX_PCT, the most the formulas count (04/12: they accepted 50 % but only 30 % was counted).
 */
export const CALC_LIMITS: Record<string, [number, number]> = {
  "t-net": [0, 1_000_000],
  "t-hours": [1, 80],
  "t-vac": [0, 20],
  "t-exp": [0, 1_000_000],
  "t-fee": [0, FEE_MAX_PCT],
  "j-r": [0, 10_000],
  "j-h": [1, 80],
  "j-f": [0, FEE_MAX_PCT],
  "fx-a": [0, 1_000_000_000],
  "fx-fee": [0, FEE_MAX_PCT],
  "fx-fixed": [0, 1_000_000],
};

/** "j-r-2" → the limits of "j-r". */
export const calcLimit = (id: string): [number, number] | undefined => CALC_LIMITS[id] ?? CALC_LIMITS[id.replace(/-\d+$/, "")];

/** The number typed in field `id`, or null when it is not a number in this language or is outside the field's range. */
export function calcValue(raw: string, id: string, locale: string): number | null {
  const lim = calcLimit(id);
  const n = parseMoneyInput(raw, locale, { max: lim ? lim[1] : Number.MAX_SAFE_INTEGER, maxDecimals: 2 });
  if (n == null) return null;
  if (lim && (n < lim[0] || n > lim[1])) return null;
  return n;
}

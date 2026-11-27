import { parseMoneyInput } from "./format";

/**
 * Numbers typed by people (QA B-03/B-09): "1.234,56", "1,234.56", "1 234,5", "12,5", "€ 30" → number.
 * Anything with letters ("1e3", "abc") is rejected instead of being read as something else. Returns null when it is not a number.
 */
export function parseUserNumber(raw: string, locale?: string): number | null {
  // APP-526 QA I1: with the locale, "1.500" (pt) and "2,000" (en) are thousands, not 1,5 or 2.
  if (locale) return parseMoneyInput(raw, locale, { allowNegative: true, max: Number.MAX_SAFE_INTEGER, maxDecimals: 4 });
  const s = raw.trim().replace(/[€$£\s  ]/g, "");
  if (!s || !/^-?[\d.,]+$/.test(s)) return null;
  const neg = s.startsWith("-");
  let v = s.replace("-", "");
  const lastComma = v.lastIndexOf(",");
  const lastDot = v.lastIndexOf(".");
  if (lastComma >= 0 && lastDot >= 0) {
    // Both present: the last one is the decimal separator.
    v = lastComma > lastDot ? v.replace(/\./g, "").replace(",", ".") : v.replace(/,/g, "");
  } else if (lastComma >= 0) {
    // Only commas: "1,234,567" or "1,234" with exactly 3 digits after every comma = thousands; otherwise decimal comma.
    v = /^\d{1,3}(,\d{3})+$/.test(v) && (v.match(/,/g)!.length > 1 || !/^0,/.test(v)) && v.split(",").length > 2 ? v.replace(/,/g, "") : v.replace(",", ".");
    if ((v.match(/,/g) ?? []).length) return null;
  } else if (lastDot >= 0 && (v.match(/\./g) ?? []).length > 1) {
    // "1.234.567" = thousands with dots.
    if (!/^\d{1,3}(\.\d{3})+$/.test(v)) return null;
    v = v.replace(/\./g, "");
  }
  const n = Number(v);
  if (!Number.isFinite(n)) return null;
  return neg ? -n : n;
}

/** A positive amount up to `max` (default 10 million), or null. */
export function parsePositive(raw: string, max = 1e7, locale?: string): number | null {
  const n = parseUserNumber(raw, locale);
  return n != null && n > 0 && n <= max ? n : null;
}

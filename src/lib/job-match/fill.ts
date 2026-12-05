import type { MatchCopy } from "./copy";

/** Small and dependency-free so the client card can use it without the copy of every language. */
export const fillMatch = (s: string, v: Record<string, string | number>) => s.replace(/\{(\w+)\}/g, (m, k: string) => (k in v ? String(v[k]) : m));

/** Below this % the role is a weak fit: the Pro line points to jobs that may fit better instead of applying here. */
export const LOW_MAX = 40;
/** From this % the verdict is "strong". */
export const STRONG_MIN = 70;

export const isLowMatch = (percent: number) => percent < LOW_MAX;
export const verdictOf = (percent: number): keyof MatchCopy["verdict"] => (percent >= STRONG_MIN ? "strong" : percent >= LOW_MAX ? "partial" : "low");

/**
 * The SOJI Pro line under the result (Pedro's sentence for 40% and up). With a real count above 0: the number (singular or
 * plural by the language's rule; "more than 50" above the cap). With 0 or no count (timeout): a line that does not say matching
 * jobs exist. `low` (under 40% for this job): "other jobs that may fit your CV better", without the invitation to apply here.
 */
export function moreLine(c: Pick<MatchCopy, "more">, more: { n: number; capped: boolean } | null, low = false, locale = "en"): string {
  if (!more || more.n <= 0) return low ? c.more.openShort : c.more.open;
  if (more.capped) return fillMatch(low ? c.more.betterCapped : c.more.countCapped, { n: more.n });
  const one = pluralOne(more.n, locale);
  const template = low ? (one ? c.more.betterOne : c.more.better) : one ? c.more.countOne : c.more.count;
  return fillMatch(template, { n: more.n });
}

/** Singular or plural for a count, by the language's own rule. */
function pluralOne(n: number, locale: string): boolean {
  try {
    return new Intl.PluralRules(locale === "pt" ? "pt-PT" : locale).select(n) === "one";
  } catch {
    return n === 1;
  }
}

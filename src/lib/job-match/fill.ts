import type { MatchCopy } from "./copy";

/** Small and dependency-free so the client card can use it without the copy of every language. */
export const fillMatch = (s: string, v: Record<string, string | number>) => s.replace(/\{(\w+)\}/g, (m, k: string) => (k in v ? String(v[k]) : m));

/**
 * The SOJI Pro line under the result (Pedro's sentence). With a real count above 0: the number ("50+" above the cap). With 0 or
 * no count (timeout): a line that does not say matching jobs exist. `blocked` (a role the visitor cannot apply to, or 35% or
 * less): the short form, without the invitation to apply to this job.
 */
export function moreLine(c: Pick<MatchCopy, "more">, more: { n: number; capped: boolean } | null, blocked = false, locale = "en"): string {
  if (!more || more.n <= 0) return blocked ? c.more.openShort : c.more.open;
  const one = !more.capped && pluralOne(more.n, locale);
  const template = one ? (blocked ? c.more.countOneShort : c.more.countOne) : blocked ? c.more.countShort : c.more.count;
  return fillMatch(template, { n: more.capped ? `${more.n}+` : more.n });
}

/** Singular or plural for a count, by the language's own rule ("50+" is always plural). */
function pluralOne(n: number, locale: string): boolean {
  try {
    return new Intl.PluralRules(locale === "pt" ? "pt-PT" : locale).select(n) === "one";
  } catch {
    return n === 1;
  }
}

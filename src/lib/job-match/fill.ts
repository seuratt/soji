import type { MatchCopy } from "./copy";

/** Small and dependency-free so the client card can use it without the copy of every language. */
export const fillMatch = (s: string, v: Record<string, string | number>) => s.replace(/\{(\w+)\}/g, (m, k: string) => (k in v ? String(v[k]) : m));

/** The Pro line under the result: Pedro's sentence with the number, "50+", without a number (count unavailable), or the variant for 0. */
export function moreLine(c: Pick<MatchCopy, "more">, more: { n: number; capped: boolean } | null): string {
  if (!more) return c.more.unknown;
  if (more.n === 0) return c.more.none;
  return fillMatch(c.more.count, { n: more.capped ? `${more.n}+` : more.n });
}

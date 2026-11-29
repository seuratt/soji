import { MIN_N, usd } from "./pay-index";
import { PLATFORMS, type Platform } from "./platforms";

/**
 * Platform comparisons, /compare/{a}-vs-{b} (SEO-20). URL tokens map to PLATFORMS ids. Only the pairs below have a page; the
 * canonical URL puts the two tokens in alphabetical order and the reversed pair answers with a 308 to it.
 */
export const COMPARE_TOKENS: Record<string, string> = {
  alignerr: "alignerr",
  "data-annotation": "dataannotation",
  handshake: "handshake-ai",
  mercor: "mercor",
  micro1: "micro1",
  outlier: "outlier",
};

/** The initial pairs of the spec (any order; canonicalPair sorts them). */
export const COMPARE_PAIRS: [string, string][] = [
  ["mercor", "micro1"],
  ["mercor", "data-annotation"],
  ["mercor", "outlier"],
  ["mercor", "handshake"],
  ["mercor", "alignerr"],
  ["micro1", "outlier"],
  ["outlier", "data-annotation"],
  ["outlier", "handshake"],
  ["outlier", "alignerr"],
  ["alignerr", "data-annotation"],
];

export const canonicalPair = (a: string, b: string) => [a, b].sort().join("-vs-");

export const COMPARE_SLUGS = COMPARE_PAIRS.map(([a, b]) => canonicalPair(a, b));

export type ParsedPair = { canonical: string; tokens: [string, string]; platforms: [Platform, Platform] };

/** A known pair in either order, or null (unknown platform, same platform twice, or a pair without a page → 404). */
export function parsePair(raw: string): ParsedPair | null {
  const parts = raw.toLowerCase().split("-vs-");
  if (parts.length !== 2 || parts[0] === parts[1]) return null;
  const canonical = canonicalPair(parts[0], parts[1]);
  if (!COMPARE_SLUGS.includes(canonical)) return null;
  const tokens = canonical.split("-vs-") as [string, string];
  const platforms = tokens.map((t) => PLATFORMS.find((p) => p.id === COMPARE_TOKENS[t])) as [Platform | undefined, Platform | undefined];
  if (!platforms[0] || !platforms[1]) return null;
  return { canonical, tokens, platforms: platforms as [Platform, Platform] };
}

/** Comparison pages that include a platform (for the "Compare {X}" links on its data page). */
export function pairsFor(platformId: string): { slug: string; other: Platform }[] {
  return COMPARE_SLUGS.map((slug) => parsePair(slug)!)
    .filter((p) => p.platforms.some((x) => x.id === platformId))
    .map((p) => ({ slug: p.canonical, other: p.platforms.find((x) => x.id !== platformId)! }));
}

/**
 * Existing "X vs Y" articles that now live on the comparison page (spec SEO-20: only micro1-vs-mercor). The article URL
 * answers with a 308 to the page, which shows the article's editorial text as a section, so nothing written is lost. The
 * other "-vs-" articles are about platforms in the running merge/control tests and stay as they are.
 */
export const COMPARE_ARTICLE_REDIRECTS: Record<string, string> = {
  "micro1-vs-mercor-which-platform-fits-your-profile": "mercor-vs-micro1",
};

export const compareForArticle = (slug: string) => COMPARE_ARTICLE_REDIRECTS[slug] ?? null;
export const articleForCompare = (pair: string) => Object.keys(COMPARE_ARTICLE_REDIRECTS).find((s) => COMPARE_ARTICLE_REDIRECTS[s] === pair) ?? null;

/** What the comparison needs per platform (from vsFacts + platform-facts). `median` is null below MIN_N priced roles. */
export type CompareSide = { name: string; listed: boolean; roles: number; median: number | null; n: number };

export type CompareT = (key: string, values?: Record<string, string | number>) => string;

/** "Which pays more?" from today's numbers; says plainly when one side or both have too few priced roles. */
export function payAnswer(a: CompareSide, b: CompareSide, date: string, t: CompareT): string {
  const ok = (s: CompareSide) => s.median !== null && s.n >= MIN_N;
  if (ok(a) && ok(b)) {
    const ma = Math.round(a.median!);
    const mb = Math.round(b.median!);
    if (ma === mb) return t("paySame", { a: a.name, b: b.name, ma: usd(ma), na: a.n, mb: usd(mb), nb: b.n, date });
    const [w, l] = ma > mb ? [a, b] : [b, a];
    return t("payMore", { winner: w.name, mw: usd(w.median!), nw: w.n, loser: l.name, ml: usd(l.median!), nl: l.n, date });
  }
  if (ok(a) || ok(b)) {
    const [has, other] = ok(a) ? [a, b] : [b, a];
    return t("payOnly", { has: has.name, m: usd(has.median!), n: has.n, date, other: other.name });
  }
  return t("payNone", { min: MIN_N });
}

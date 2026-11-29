import { MIN_N, usd } from "./pay-index";
import { PLATFORMS, type Platform } from "./platforms";
import { processFor, sourcedCount } from "./platform-process";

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

/** The comparison page of two platform ids (any order), or null when the pair has no page. */
export function pairSlugFor(idA: string, idB: string): string | null {
  const token = (id: string) => Object.keys(COMPARE_TOKENS).find((t) => COMPARE_TOKENS[t] === id);
  const a = token(idA);
  const b = token(idB);
  if (!a || !b || a === b) return null;
  const slug = canonicalPair(a, b);
  return COMPARE_SLUGS.includes(slug) ? slug : null;
}

/** Platforms the compare-platforms tool offers (SEO-29): those with roles on SOJI or sourced process facts. */
export const TOOL_PLATFORMS = PLATFORMS.filter((p) => !!p.company || sourcedCount(processFor(p.id)) > 0);

export type ToolSelection = { ids: string[]; status: "pick" | "tooFew" | "tooMany" | "ok"; pair: string | null };

/** Reads `?p=a&p=b` (or "a,b"): known ids only, no duplicates, in the order picked. 2–3 → ok; a known pair → its page. */
export function parseSelection(raw: string | string[] | undefined): ToolSelection {
  const values = (Array.isArray(raw) ? raw : raw ? [raw] : []).flatMap((v) => v.split(","));
  const ids = [...new Set(values.map((v) => v.trim().toLowerCase()).filter((v) => TOOL_PLATFORMS.some((p) => p.id === v)))];
  if (ids.length === 0) return { ids, status: "pick", pair: null };
  if (ids.length === 1) return { ids, status: "tooFew", pair: null };
  if (ids.length > 3) return { ids: ids.slice(0, 3), status: "tooMany", pair: null };
  return { ids, status: "ok", pair: ids.length === 2 ? pairSlugFor(ids[0], ids[1]) : null };
}

/**
 * Corrections to the moved article's text where it contradicts a sourced fact (QA final F-6): it called Mercor's screening "a
 * domain expert interview"; Mercor's own help page describes an AI interviewer (platform-process.ts). Applied when the text is
 * shown on the comparison page, in EN/PT/ES (the languages the article exists in).
 */
export const COMPARE_EDITORIAL_FIXES: Record<string, [string, string][]> = {
  "micro1-vs-mercor-which-platform-fits-your-profile": [
    ["resume, a domain expert interview and work authorization", "resume, an AI interview (an AI interviewer asks role-specific questions) and work authorization"],
    ["expect the domain expert interview to focus on your specialist knowledge", "expect an AI interviewer to ask role-specific questions about your specialist knowledge"],
    ["currículo, entrevista de especialista e autorização de trabalho", "currículo, entrevista com IA (um entrevistador de IA faz perguntas sobre a função) e autorização de trabalho"],
    ["conta com uma entrevista de especialista centrada no teu conhecimento especializado", "conta com uma entrevista com IA, com perguntas sobre a função e o teu conhecimento especializado"],
    ["currículum, entrevista de experto y autorización de trabajo", "currículum, entrevista con IA (un entrevistador de IA hace preguntas sobre el puesto) y autorización de trabajo"],
    ["espera que la entrevista de experto se centre en tus conocimientos especializados", "espera una entrevista con IA, con preguntas sobre el puesto y tus conocimientos especializados"],
  ],
};

export function fixEditorial(slug: string, content: string): string {
  return (COMPARE_EDITORIAL_FIXES[slug] ?? []).reduce((text, [from, to]) => text.split(from).join(to), content);
}

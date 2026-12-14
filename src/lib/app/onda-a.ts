import type { AppSettings } from "./settings";
import { FIT_HIGH, FIT_TOP } from "./fit-band";
import { forYouCandidates } from "./for-you-pick";

/**
 * Onda A of the SOJI App sales plan (AUDITORIA_JOBLIME_FUNCIONALIDADES_VENDAS_2026-12-13 §5.2, §5.3, §6; Pedro's poll of
 * 2026-12-13). Pure rules shared by the pages, the actions and the tests:
 *
 * - the switch (`onda_a`: off | preview | on, like `gamification`);
 * - the free match level (forte / bom / fraco) — the exact %, why and what is missing stay Pro. The free payload never
 *   carries the score: the level and the order are computed on the server (honest lock, never a blurred fake number);
 * - the 3-step wizard (CV or pasted text → country, role, workplace → "O teu match") and the "Melhora o teu match" list
 *   that replaces the other steps of the old wizard.
 */

export function ondaAOn(
  settings: Pick<AppSettings, "ondaA" | "ondaAPreview">,
  account: { email?: string | null } | null,
  opts: { query?: string | null; env?: string } = {},
): boolean {
  const env = opts.env ?? process.env.NODE_ENV;
  if (env === "development" && (opts.query === "on" || opts.query === "off")) return opts.query === "on";
  // Local screenshots only: SOJI_DEV_ONDA=on turns Ondas A and B on for the whole dev server (never outside development).
  if (env === "development" && process.env.SOJI_DEV_ONDA === "on") return true;
  if (settings.ondaA === "on") return true;
  if (settings.ondaA === "preview") {
    const email = account?.email?.trim().toLowerCase();
    return !!email && settings.ondaAPreview.includes(email);
  }
  return false;
}

/** The `onda` parameter of the requested path (`x-app-path`: path + query), for the development override. */
export function ondaQueryFromPath(path: string | null | undefined): string | null {
  if (!path) return null;
  const i = path.indexOf("?");
  return i < 0 ? null : new URLSearchParams(path.slice(i + 1)).get("onda");
}

/** Free match level: the same bands as the % (fit-band.ts): ≥ 85 forte, 70–84 bom, below fraco. */
export type MatchLevel = "strong" | "good" | "weak";
export const MATCH_LEVELS: readonly MatchLevel[] = ["strong", "good", "weak"];
export function matchLevel(score: number | null | undefined): MatchLevel | null {
  if (score == null || !Number.isFinite(score)) return null;
  return score >= FIT_TOP ? "strong" : score >= FIT_HIGH ? "good" : "weak";
}

/** Fields that reveal the exact score or its reasons: stripped from every row sent to a free account. */
type ScoredRow = {
  slug: string;
  matched: boolean;
  score: number | null;
  elig: { status: string } | null;
  fit?: { eligible: boolean; reasons: { blocking: boolean }[] } | null;
  reason?: unknown;
  why?: string[];
  fitParts?: unknown;
  fitText?: string[];
  missingLangs?: string[];
  notFit?: unknown;
  notFitText?: string;
  scoreCap?: number;
  payLow?: boolean;
  levelGap?: boolean;
  sizeFit?: boolean | null;
  avoided?: boolean;
  typeRank?: 0 | 1 | 2 | null;
  visa?: unknown;
  visaText?: unknown;
  level?: MatchLevel | null;
  teaserRank?: number;
};

/**
 * The free view of a scored list: every fit keeps `matched` with its level and its place in "Para ti" (`teaserRank`, the
 * paid order); nothing else of the scoring leaves the server (no score, no eligibility verdict, no reasons). Rows that are
 * not fits read as unscored (`matched: false`), exactly like the free list today.
 */
export function teaserRows<T extends ScoredRow>(rows: T[]): T[] {
  return teaserSplit(rows).rows;
}

/** Pedro 2026-12-14: with this many strong matches or more, the free plan sees only the best `STRONG_FREE`. */
export const STRONG_LOCK_MIN = 4;
export const STRONG_FREE = 2;

/** The slugs the free plan does not see: strong fits past the best STRONG_FREE, once there are STRONG_LOCK_MIN or more. */
export function lockedStrongSlugs(ranked: { slug: string; score: number | null }[]): Set<string> {
  const strong = ranked.filter((j) => matchLevel(j.score) === "strong");
  return new Set(strong.length >= STRONG_LOCK_MIN ? strong.slice(STRONG_FREE).map((j) => j.slug) : []);
}

/**
 * `teaserRows` plus the strong-match cut (Pedro 2026-12-14): when the person has STRONG_LOCK_MIN strong fits or more, only
 * the best STRONG_FREE keep their place in "Para ti"; the others leave the free payload as plain unscored rows (still in
 * "Todas" by date, nothing marks them) and are only counted (`lockedStrong`), so the browser never learns which they are.
 */
export function teaserSplit<T extends ScoredRow>(rows: T[]): { rows: T[]; lockedStrong: number } {
  const ranked = forYouCandidates(rows);
  const hidden = lockedStrongSlugs(ranked);
  const order = new Map(ranked.filter((j) => !hidden.has(j.slug)).map((j, i) => [j.slug, i]));
  const out = rows.map((j) => {
    const rank = order.get(j.slug);
    const level = rank == null ? null : matchLevel(j.score);
    const out = { ...j, matched: rank != null, score: null, elig: null, fit: null, level, teaserRank: rank };
    for (const k of ["reason", "why", "fitParts", "fitText", "missingLangs", "notFit", "notFitText", "scoreCap", "payLow", "levelGap", "sizeFit", "avoided", "typeRank", "visa", "visaText"] as const) delete (out as Record<string, unknown>)[k];
    if (rank == null) delete (out as Record<string, unknown>).teaserRank;
    return out;
  });
  return { rows: out, lockedStrong: hidden.size };
}

/** "Para ti" for the free plan: the fits in the paid order (teaserRank), first `top`. */
export function teaserForYou<T extends { teaserRank?: number; matched: boolean }>(rows: T[], top = 10): T[] {
  return rows
    .filter((j) => j.matched && j.teaserRank != null)
    .sort((a, b) => a.teaserRank! - b.teaserRank!)
    .slice(0, top);
}

// ---------------------------------------------------------------------------------------------------------------
// The 3-step wizard
// ---------------------------------------------------------------------------------------------------------------

export type QuickStep = "cv" | "basics" | "match";
export const QUICK_STEPS: readonly QuickStep[] = ["cv", "basics", "match"];
export const isQuickStep = (v: unknown): v is QuickStep => typeof v === "string" && (QUICK_STEPS as readonly string[]).includes(v);

/** Pasted LinkedIn / free text: at least a short paragraph, at most a long CV. */
export const PASTE_MIN = 80;
export const PASTE_MAX = 20_000;

/**
 * Where the wizard opens: a valid `?step=` (never past the first unfinished one), else the first step not done yet.
 * `basics` needs the CV step behind it (a CV or the pasted text, or "skip"); `match` needs country + role.
 */
export function quickStart(search: string | null | undefined, has: { cv: boolean; basics: boolean }): QuickStep {
  const furthest: QuickStep = has.basics ? "match" : has.cv ? "basics" : "cv";
  const raw = search ? new URLSearchParams(search).get("step") : null;
  if (isQuickStep(raw) && QUICK_STEPS.indexOf(raw) <= QUICK_STEPS.indexOf(furthest)) return raw;
  return furthest;
}

/** The old wizard's steps that remain as "Melhora o teu match" items (each opens that step of the full wizard). */
export type ImproveId = "languages" | "skills" | "seniority" | "workAuth" | "remote" | "pay" | "availability" | "sectors";
export type ImproveProfile = {
  languages?: unknown;
  skills?: number;
  seniority?: string | null;
  nationalities?: unknown;
  workCountries?: unknown;
  remoteScope?: unknown;
  minPay?: unknown;
  startWhen?: string | null;
  sectorsSeek?: unknown;
  sectorsAvoid?: unknown;
};
const listed = (v: unknown) => Array.isArray(v) && v.length > 0;
const keyed = (v: unknown) => !!v && typeof v === "object" && Object.keys(v as object).length > 0;
export const IMPROVE_ITEMS: readonly { id: ImproveId; done: (p: ImproveProfile) => boolean }[] = [
  { id: "languages", done: (p) => listed(p.languages) },
  { id: "skills", done: (p) => (p.skills ?? 0) > 0 },
  { id: "seniority", done: (p) => !!p.seniority },
  { id: "workAuth", done: (p) => listed(p.nationalities) || listed(p.workCountries) },
  { id: "remote", done: (p) => listed(p.remoteScope) },
  { id: "pay", done: (p) => keyed(p.minPay) },
  { id: "availability", done: (p) => !!p.startWhen },
  { id: "sectors", done: (p) => listed(p.sectorsSeek) || listed(p.sectorsAvoid) },
];
export function improveList(p: ImproveProfile): { id: ImproveId; done: boolean }[] {
  return IMPROVE_ITEMS.map((i) => ({ id: i.id, done: i.done(p) }));
}

/** Free job alerts (Pedro 2026-12-13): weekly or off; daily stays Pro. */
export const freeAlertAllowed = (frequency: string) => frequency === "WEEKLY" || frequency === "OFF";

import { FIT_HIGH, FIT_TOP } from "@/lib/app/fit-band";
import type { MatchError, MatchResponse } from "./run";
import type { Gap } from "./score";

/**
 * "Ver como o meu CV encaixa nesta vaga" on the public job page (Pedro 2026-12-13): a modal instead of the separate CV check page.
 * It reuses the match card's rule-based reading (lib/job-match/handle.ts → run.ts → score.ts: no AI, nothing stored) and turns
 * its answer into the free view: the level only (forte / bom / fraco, the App's bands in lib/app/fit-band.ts), never the number,
 * and up to 3 things to fix. Client-safe: no server imports.
 */

export type CvFitLevel = "strong" | "good" | "weak";
export const CVFIT_GAPS_MAX = 3;
/** The App sign-up `?src=` of this modal (lib/app/signup-src.ts keeps any short slug). */
export const CVFIT_SRC = "cvfit";

export type CvFitResponse = { ok: true; level: CvFitLevel; gaps: Gap[] } | { ok: false; error: MatchError };

/** Same bands as the App's free level (lib/app/onda-a.ts matchLevel): ≥ 85 strong, 70–84 good, below weak. */
export function cvFitLevel(percent: number, blocked = false): CvFitLevel {
  if (blocked || !Number.isFinite(percent)) return "weak";
  return percent >= FIT_TOP ? "strong" : percent >= FIT_HIGH ? "good" : "weak";
}

/**
 * The free answer: the level and at most 3 gaps. Drops the %, the reasons, the "X more jobs" count and the CV text the match
 * route may send back, so none of them reaches an anonymous visitor.
 */
export function toCvFit(res: MatchResponse): CvFitResponse {
  if (!res.ok) return { ok: false, error: res.error };
  return { ok: true, level: cvFitLevel(res.percent, res.blocked), gaps: res.gaps.slice(0, CVFIT_GAPS_MAX) };
}

/**
 * The App sign-up from this modal. Same locale rule as the apply popup (lib/pro/gate-storage.ts applyRegisterHref): the App is
 * in pt and es (prefixed) and en (no prefix); every other site language goes to the English App.
 */
export function cvFitRegisterHref(locale: string, jobSlug: string): string {
  const l = locale === "pt" || locale === "es" ? locale : "en";
  const base = `${l === "en" ? "" : `/${l}`}/app/register?src=${CVFIT_SRC}`;
  return /^[a-z0-9][a-z0-9-]{0,190}$/.test(jobSlug) ? `${base}&job=${jobSlug}` : base;
}

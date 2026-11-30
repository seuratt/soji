/**
 * Jobs to compare (APP-518, PLANO_REDESIGN_UX_UI.md §8 F4): up to 3 roles, kept in the URL as `?cmp=a,b,c` so a reload
 * or a shared link keeps them and every view and filter of Vagas sees the same selection (APP-516 QA I3: the selection
 * is global; roles hidden by the view or a filter still count).
 *
 * Pure functions, shared by the screen and the tests. Unknown, repeated or malformed slugs are dropped, never thrown.
 */

export const COMPARE_PARAM = "cmp";
export const COMPARE_MAX = 3;

import { isJobRef } from "./job-ref";

/** A SOJI job slug, a Tech & Startups row ("tech:<slug>") or a Worldwide row ("world:<slug>", APP-549): the shared parser. */
export function isCompareSlug(s: string): boolean {
  return isJobRef(s);
}

type ParamsLike = { get(name: string): string | null };

/**
 * The selection from the URL: valid slugs, in URL order, without repeats, at most 3. With `allowed`, slugs that are not
 * in the list (closed roles, a link from another plan) are dropped too.
 */
export function parseCompare(params: ParamsLike, allowed?: (slug: string) => boolean): string[] {
  const raw = params.get(COMPARE_PARAM);
  if (!raw) return [];
  const out: string[] = [];
  for (const part of raw.split(",")) {
    const s = part.trim();
    if (!s || !isCompareSlug(s) || out.includes(s)) continue;
    if (allowed && !allowed(s)) continue;
    out.push(s);
    if (out.length === COMPARE_MAX) break;
  }
  return out;
}

/** Ticks or unticks one role. A 4th role is refused (the list is returned unchanged). */
export function toggleCompare(list: readonly string[], slug: string, on: boolean): string[] {
  const has = list.includes(slug);
  if (on === has) return [...list];
  if (!on) return list.filter((s) => s !== slug);
  if (list.length >= COMPARE_MAX || !isCompareSlug(slug)) return [...list];
  return [...list, slug];
}

/**
 * Writes the selection into `base` (keeps every other parameter: view, q, f, job, v2ready) and returns the search string
 * without "?" ("" when nothing is left). An empty selection removes `cmp`. Commas and the "tech:" / "world:" colon stay readable.
 */
export function writeCompare(base: string | URLSearchParams, slugs: readonly string[]): string {
  const p = new URLSearchParams(base);
  const clean = parseCompare({ get: () => slugs.join(",") });
  if (clean.length) p.set(COMPARE_PARAM, clean.join(","));
  else p.delete(COMPARE_PARAM);
  return p.toString().replace(/%2C/gi, ",").replace(/%3A/gi, ":");
}

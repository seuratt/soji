import { getCountryFacet } from "@/lib/job-facets";
import { parseLocation } from "@/lib/geo/parse-location";
import { visaCountryFromSlug } from "./visa-copy";

/**
 * "Most searched" countries for the Worldwide header menu, rebuilt weekly by scripts/world-nav-searched.ts from:
 *  1. our own counter (PageHit, anonymous daily path counts): visits to the Worldwide country hubs, the visa hubs and the
 *     AI-jobs country pages (paths are stored without the locale prefix);
 *  2. optionally a Search Console export the person running the script downloaded (CSV with a "Top queries" or "Top pages"
 *     first column and Clicks/Impressions columns): queries are read with the location parser, pages by their path.
 * Score per country = page visits + 3 × GSC clicks + GSC impressions / 50. The default list (geo-hub-paths DEFAULT_SEARCHED)
 * stays when there is not enough data.
 */
export const NAV_SEARCHED_KEY = "world_nav_searched";

/** Country of a counted path, or null ("/jobs/worldwide/country/portugal" → PT). */
export function countryOfPath(path: string): string | null {
  const p = path.replace(/^https?:\/\/[^/]+/, "").replace(/^\/(pt|es|fr|de|it|hi)(?=\/)/, "").split(/[?#]/)[0];
  let m = /^\/jobs\/worldwide\/(?:country|visa-sponsorship)\/([a-z0-9-]+)\/?$/.exec(p);
  if (m) return visaCountryFromSlug(m[1]);
  m = /^\/jobs\/country\/([a-z0-9-]+)\/?$/.exec(p);
  if (m) return getCountryFacet(m[1])?.iso ?? null;
  return null;
}

/** Rows of a Search Console CSV export: first column (query or page), clicks, impressions. */
export function parseGscCsv(text: string): { key: string; clicks: number; impressions: number }[] {
  const lines = text.replace(/^﻿/, "").split(/\r?\n/).filter((l) => l.trim());
  if (lines.length < 2) return [];
  const split = (l: string) => (l.match(/("([^"]|"")*"|[^,]*)(,|$)/g) ?? []).map((c) => c.replace(/,$/, "").replace(/^"|"$/g, "").replace(/""/g, '"').trim());
  const head = split(lines[0]).map((h) => h.toLowerCase());
  const ci = head.findIndex((h) => /clicks|cliques|clics/.test(h));
  const ii = head.findIndex((h) => /impressions|impressões|impresiones/.test(h));
  if (ci < 0 || ii < 0) return [];
  return lines.slice(1).map(split).map((c) => ({ key: c[0] ?? "", clicks: Number((c[ci] ?? "0").replace(/[^\d.]/g, "")) || 0, impressions: Number((c[ii] ?? "0").replace(/[^\d.]/g, "")) || 0 }));
}

/** Country named by a GSC row: a page by its path, a query only when it names a country or a state outright. */
export function countryOfGscKey(key: string): string | null {
  if (/^https?:\/\/|^\//.test(key)) return countryOfPath(key);
  const p = parseLocation(key);
  return p.primary && (p.confidence === "explicit" || p.confidence === "subdivision") ? p.primary : null;
}

/** Top `n` countries by score; null when fewer than `min` countries have data (keep the current list). */
export function rankSearched(
  hits: { path: string; n: number }[],
  gsc: { key: string; clicks: number; impressions: number }[] = [],
  { n = 10, min = 5 } = {},
): string[] | null {
  const score = new Map<string, number>();
  const add = (c: string | null, v: number) => { if (c && v > 0) score.set(c, (score.get(c) ?? 0) + v); };
  for (const h of hits) add(countryOfPath(h.path), h.n);
  for (const g of gsc) add(countryOfGscKey(g.key), g.clicks * 3 + g.impressions / 50);
  const ranked = [...score.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).map(([c]) => c);
  return ranked.length >= min ? ranked.slice(0, n) : null;
}

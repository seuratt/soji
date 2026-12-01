import { wdb, worldEnabled } from "@/lib/world/db";
import { readSnapshot } from "@/lib/world/queries";
import { worldOnVps } from "@/lib/world/store";
import { worldRowFacets } from "./world-feed";
import { facetCounts, type FacetCounts, type FilterRow, type JobFilters } from "./job-filters";
import { visaStatusFor } from "./visa-status";

/**
 * APP-553 · Counts of the App filters for Worldwide roles, without counting in a request.
 *
 * VPS rule (2026-11-30, the /jobs/worldwide 404): no whole-table aggregate inside a page or an action. So the counts come
 * from one snapshot, `snap:appCube`, written by scripts/world-snapshots.ts every 10 minutes: open, not mirrored, hybrid and
 * on-site roles grouped by country, work mode, kinds, areas, sectors, level, the ad's visa signal, "states a salary" and
 * "posted in the last 7 days" (a few thousand cells). From it the browser-side rule (`facetCounts`) gives every option's
 * count with the other filters applied, for any scope and any person (visa states are worked out per cell from the
 * country). `snap:appCities` holds the top cities per country (their counts ignore the other filters).
 *
 * Not in the cube (the counts would be wrong, so none is shown for Worldwide): a search term, a city, a salary minimum.
 * Off the VPS (local and tests), the cube is computed in this process and kept 10 minutes, like `worldFacetCounts`.
 * A missing snapshot → no Worldwide counts (never an error).
 */
export type CubeCell = [country: string, mode: "h" | "o", kinds: string, areas: string, sectors: string, level: string, visa: "y" | "n" | "", pay: 0 | 1, fresh: 0 | 1, n: number];
export type AppCube = { at: string; cells: CubeCell[] };
export type AppCities = Record<string, { city: string; n: number }[]>;

export const CUBE_FRESH_DAYS = 7;

export async function computeAppCube(): Promise<AppCube> {
  const rows = await wdb().$queryRawUnsafe<{ c: string; m: string; k: string | null; a: string | null; s: string | null; l: string | null; v: string | null; p: bigint | number; f: bigint | number; n: bigint | number }[]>(
    "SELECT `country` AS c, `workMode` AS m, `appKinds` AS k, `appAreas` AS a, `appSectors` AS s, `appLevel` AS l, `visa` AS v, " +
      "(`salaryMin` IS NOT NULL) AS p, (COALESCE(`postedAt`, `firstSeenAt`) >= NOW() - INTERVAL " + CUBE_FRESH_DAYS + " DAY) AS f, COUNT(*) AS n " +
      "FROM `WorldJob` WHERE `closedAt` IS NULL AND `techSlug` IS NULL AND `workMode` IN ('hybrid','onsite') GROUP BY c, m, k, a, s, l, v, p, f",
  );
  return {
    at: new Date().toISOString(),
    cells: rows.map((r) => [r.c, r.m === "hybrid" ? "h" : "o", r.k ?? "", r.a ?? "", r.s ?? "", r.l ?? "", r.v === "yes" ? "y" : r.v === "no" ? "n" : "", Number(r.p) ? 1 : 0, Number(r.f) ? 1 : 0, Number(r.n)]),
  };
}

export async function computeAppCities(perCountry = 40): Promise<AppCities> {
  const rows = await wdb().$queryRawUnsafe<{ c: string; city: string; n: bigint | number }[]>(
    "SELECT `country` AS c, `appCity` AS city, COUNT(*) AS n FROM `WorldJob` WHERE `closedAt` IS NULL AND `techSlug` IS NULL AND `workMode` IN ('hybrid','onsite') AND `appCity` <> '' GROUP BY c, city",
  );
  const out: AppCities = {};
  for (const r of rows) (out[r.c] ??= []).push({ city: r.city, n: Number(r.n) });
  for (const c of Object.keys(out)) out[c] = out[c].sort((a, b) => b.n - a.n).slice(0, perCountry);
  return out;
}

const local: { cube?: { at: number; v: AppCube }; cities?: { at: number; v: AppCities }; p?: Promise<unknown> } = {};
const LOCAL_TTL = 600_000;

/** The cube: the VPS snapshot, or (off the VPS) this process's copy, refreshed in the background after 10 minutes. */
export async function appCube(): Promise<AppCube | null> {
  if (!worldEnabled()) return null;
  if (worldOnVps()) return readSnapshot<AppCube | null>("appCube", null);
  const refresh = () => (local.p ??= Promise.all([computeAppCube(), computeAppCities()]).then(([c, ci]) => {
    local.cube = { at: Date.now(), v: c };
    local.cities = { at: Date.now(), v: ci };
  }).catch(() => {}).finally(() => { local.p = undefined; }));
  if (local.cube) {
    if (Date.now() - local.cube.at > LOCAL_TTL) void refresh();
    return local.cube.v;
  }
  await refresh();
  // Filled by refresh() (TypeScript keeps the narrowing from the check above).
  return (local.cube as { v: AppCube } | undefined)?.v ?? null;
}
export async function appCities(): Promise<AppCities> {
  if (!worldEnabled()) return {};
  if (worldOnVps()) return readSnapshot<AppCities>("appCities", {});
  await appCube();
  return local.cities?.v ?? {};
}

export type CubeQuery = {
  filters: JobFilters;
  /** Countries the list reads when no country is chosen (the person's scope); null = any. */
  scope: string[] | null;
  /** Work modes of the scope (hybrid / on-site); null = both. */
  scopeModes: ("hybrid" | "onsite")[] | null;
  fresh: boolean;
  rights: Set<string> | null;
};

/** The cube cells as filter rows (one per cell, weighted), restricted to the scope and "Novas". */
export function cubeRows(cube: AppCube, q: CubeQuery): FilterRow[] {
  const scope = q.filters.countries.length ? null : q.scope ? new Set(q.scope) : null;
  const out: FilterRow[] = [];
  for (const [country, m, k, a, s, l, v, p, f, n] of cube.cells) {
    if (scope && !scope.has(country)) continue;
    const mode = m === "h" ? "hybrid" : "onsite";
    if (q.scopeModes && !q.scopeModes.includes(mode)) continue;
    if (q.fresh && !f) continue;
    const facets = worldRowFacets({ country, workMode: mode, visa: v === "y" ? "yes" : v === "n" ? "no" : null, salaryMin: p ? 1 : null, salaryMax: null, salaryCurrency: null, salaryPeriod: null, appKinds: k, appAreas: a, appSectors: s, appLevel: l, appCity: null });
    // The cube knows only "states a salary" (no amount nor currency).
    facets.pay = p ? { cur: "", year: null, hour: null } : null;
    out.push({ facets, n, visa: visaStatusFor({ countries: facets.countries, ad: facets.ad }, q.rights) });
  }
  return out;
}

/**
 * Worldwide counts for the filters (each option with the other filters applied). null when they cannot be exact from the
 * snapshot (a search, a city or a salary minimum is on) or when there is no snapshot.
 */
export function cubeCounts(cube: AppCube | null, q: CubeQuery & { search: string }): FacetCounts | null {
  if (!cube || q.search.trim() || q.filters.city || q.filters.min != null) return null;
  // "States a salary" is in the cube; its currency is not, so the minimum's options get no Worldwide count.
  return facetCounts(cubeRows(cube, q), { ...q.filters, min: null });
}

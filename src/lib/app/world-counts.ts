import { wdb, worldEnabled } from "@/lib/world/db";
import { readSnapshot } from "@/lib/world/queries";
import { worldOnVps } from "@/lib/world/store";
import { worldRowFacets } from "./world-feed";
import { facetCounts, type FacetCounts, type FilterRow, type JobFilters } from "./job-filters";
import { visaStatusFor, type SponsorRecord } from "./visa-status";
import { cityKey } from "@/lib/world/app-facets";

/**
 * APP-553 · Counts of the App filters for Worldwide roles, without counting in a request.
 *
 * VPS rule (2026-11-30, the /jobs/worldwide 404): no whole-table aggregate inside a page or an action. The counts come from
 * snapshots written by scripts/world-snapshots.ts every 10 minutes: open, not mirrored, hybrid and on-site roles grouped by
 * country, work mode, kinds, areas, sectors, level, the ad's visa signal, the register signal (appReg), "states a salary" and
 * "posted in the last 7 days". QA I4: stored as ONE ROW PER COUNTRY (`snap:appCube:<CC>`, plus `snap:appCube` with the list
 * of countries), never one growing JSON. From the cells the browser-side rule (`facetCounts`) gives every option's count with
 * the other filters applied, for any scope and person. B1: there is no read window, so these counts equal the reachable rows.
 *
 * Not in the cells (no Worldwide count is shown, the panel says so): a search term, a city, a salary minimum.
 * Off the VPS (local and tests), the cells are computed in this process and kept 10 minutes. A missing snapshot → no counts.
 */
export type CubeCell = [mode: "h" | "o", kinds: string, areas: string, sectors: string, level: string, visa: "y" | "n" | "", reg: 0 | 1, pay: 0 | 1, fresh: 0 | 1, n: number];
export type AppCube = { at: string; byCountry: Record<string, CubeCell[]> };
export type AppCities = Record<string, { city: string; n: number }[]>;

export const CUBE_FRESH_DAYS = 7;

export async function computeAppCube(): Promise<AppCube> {
  const rows = await wdb().$queryRawUnsafe<{ c: string; m: string; k: string | null; a: string | null; s: string | null; l: string | null; v: string | null; r: bigint | number | null; p: bigint | number; f: bigint | number; n: bigint | number }[]>(
    "SELECT `country` AS c, `workMode` AS m, `appKinds` AS k, `appAreas` AS a, `appSectors` AS s, `appLevel` AS l, `visa` AS v, (`appReg` = 1) AS r, " +
      "(`salaryMin` IS NOT NULL) AS p, (COALESCE(`postedAt`, `firstSeenAt`) >= NOW() - INTERVAL " + CUBE_FRESH_DAYS + " DAY) AS f, COUNT(*) AS n " +
      "FROM `WorldJob` WHERE `closedAt` IS NULL AND `techSlug` IS NULL AND `workMode` IN ('hybrid','onsite') GROUP BY c, m, k, a, s, l, v, r, p, f",
  );
  const byCountry: Record<string, CubeCell[]> = {};
  for (const x of rows)
    (byCountry[x.c] ??= []).push([x.m === "hybrid" ? "h" : "o", x.k ?? "", x.a ?? "", x.s ?? "", x.l ?? "", x.v === "yes" ? "y" : x.v === "no" ? "n" : "", Number(x.r) ? 1 : 0, Number(x.p) ? 1 : 0, Number(x.f) ? 1 : 0, Number(x.n)]);
  return { at: new Date().toISOString(), byCountry };
}

/**
 * Writes the cube as one snapshot row per country under a NEW version id, then switches the index row last (round 2 N10),
 * so a reader always sees one version: it reads the index (version + countries) and then that version's rows. The rows of
 * versions older than the previous one are deleted afterwards (the previous stays for readers mid-read).
 */
export async function writeAppCube(cube: AppCube): Promise<{ countries: number; cells: number; largestKB: number; version: string }> {
  const { writeSnapshot, readSnapshot: read } = await import("@/lib/world/queries");
  const version = Date.now().toString(36);
  const previous = (await read<{ version?: string } | null>("appCube", null))?.version;
  let cells = 0, largest = 0;
  for (const [c, list] of Object.entries(cube.byCountry)) {
    cells += list.length;
    largest = Math.max(largest, JSON.stringify(list).length);
    await writeSnapshot(`appCube:${version}:${c || "--"}`, list);
  }
  await writeSnapshot("appCube", { at: cube.at, version, countries: Object.keys(cube.byCountry).map((c) => c || "--") });
  // Old versions (and the unversioned rows of round 1): keep the current and the previous one.
  const keep = [version, previous].filter(Boolean).map((v) => `snap:appCube:${v}:`);
  const old = await wdb().worldCrawlState.findMany({ where: { source: { startsWith: "snap:appCube:" } }, select: { source: true } });
  const drop = old.map((o) => o.source).filter((src) => !keep.some((k) => src.startsWith(k)));
  for (let i = 0; i < drop.length; i += 500) await wdb().worldCrawlState.deleteMany({ where: { source: { in: drop.slice(i, i + 500) } } });
  return { countries: Object.keys(cube.byCountry).length, cells, largestKB: Math.round(largest / 1024), version };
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
const vps: { cube?: { at: number; v: AppCube | null } } = {};
const LOCAL_TTL = 600_000;
const VPS_TTL = 300_000;

/** The cube: the VPS snapshot rows (kept 5 minutes in memory), or (off the VPS) this process's copy, refreshed after 10 min. */
export async function appCube(): Promise<AppCube | null> {
  if (!worldEnabled()) return null;
  if (worldOnVps()) {
    if (vps.cube && Date.now() - vps.cube.at < VPS_TTL) return vps.cube.v;
    const index = await readSnapshot<{ at: string; version?: string; countries: string[] } | null>("appCube", null);
    if (!index?.version) return null;
    const byCountry: Record<string, CubeCell[]> = {};
    // One version only: the index names it, and its rows were all written before the index switched.
    for (const c of index.countries) byCountry[c === "--" ? "" : c] = await readSnapshot<CubeCell[]>(`appCube:${index.version}:${c}`, []);
    vps.cube = { at: Date.now(), v: { at: index.at, byCountry } };
    return vps.cube.v;
  }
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

const REGISTER_OF: Record<string, SponsorRecord["register"]> = { GB: "uk_sponsors", US: "us_h1b", NL: "nl_ind", CA: "ca_lmia" };

/** The cube cells as filter rows (one per cell, weighted). `scoped`: only the scope's countries (no country chosen). */
export function cubeRows(cube: AppCube, q: CubeQuery, scoped = true): FilterRow[] {
  const scope = scoped && !q.filters.countries.length && q.scope ? new Set(q.scope) : null;
  const out: FilterRow[] = [];
  for (const [country, cells] of Object.entries(cube.byCountry)) {
    if (scope && !scope.has(country)) continue;
    for (const [m, k, a, s, l, v, r, p, f, n] of cells) {
      const mode = m === "h" ? "hybrid" : "onsite";
      if (q.scopeModes && !q.scopeModes.includes(mode)) continue;
      if (q.fresh && !f) continue;
      const facets = worldRowFacets({ country, workMode: mode, visa: v === "y" ? "yes" : v === "n" ? "no" : null, salaryMin: p ? 1 : null, salaryMax: null, salaryCurrency: null, salaryPeriod: null, appKinds: k, appAreas: a, appSectors: s, appLevel: l, appCity: null, appReg: r });
      // The cube knows only "states a salary" (no amount nor currency).
      facets.pay = p ? { cur: "", year: null, hour: null } : null;
      const registers = r && REGISTER_OF[country] ? [{ register: REGISTER_OF[country], country, date: "", count: null }] : [];
      out.push({ facets, n, visa: visaStatusFor({ countries: facets.countries, ad: facets.ad, registers }, q.rights) });
    }
  }
  return out;
}

/**
 * Worldwide counts for the filters (each option with the other filters applied). Country counts ignore the person's scope
 * (QA I5, decision 4: every country with roles is listed); the other groups count the scope. null when the cells cannot
 * give exact numbers (a search, a city or a salary minimum is on) or there is no snapshot.
 */
const countCache = new Map<string, { cube: AppCube; v: FacetCounts }>();
export function cubeCounts(cube: AppCube | null, q: CubeQuery & { search: string }): FacetCounts | null {
  if (!cube || q.search.trim() || q.filters.city || q.filters.min != null) return null;
  // The same cells answer the same question: kept per cube (a new snapshot drops them), at most 500 entries.
  const key = JSON.stringify([q.filters, q.scope, q.scopeModes, q.fresh, q.rights ? [...q.rights].sort() : null]);
  const hit = countCache.get(key);
  if (hit && hit.cube === cube) return hit.v;
  const v = cubeCountsUncached(cube, q);
  if (countCache.size > 500) countCache.clear();
  countCache.set(key, { cube, v });
  return v;
}
function cubeCountsUncached(cube: AppCube, q: CubeQuery & { search: string }): FacetCounts {
  const f = { ...q.filters, min: null };
  const scoped = facetCounts(cubeRows(cube, q, true), f);
  if (q.filters.countries.length || !q.scope) return scoped;
  const all = facetCounts(cubeRows(cube, q, false), f);
  return { ...scoped, country: all.country, countrySponsors: all.countrySponsors };
}

/** Roles per posting key in the scope with no other filter (the posting driver's estimate, world-feed.ts pickDriver). */
export function postingEstimates(cube: AppCube | null, q: CubeQuery, cities: { city: string; n: number }[] = []): Record<string, number> {
  if (!cube) return {};
  const rows = cubeRows(cube, { ...q, filters: { ...q.filters, countries: q.filters.countries } }, true).filter((r) => !q.filters.countries.length || r.facets!.countries.some((c) => q.filters.countries.includes(c)));
  const est: Record<string, number> = {};
  const add = (k: string, n: number) => (est[k] = (est[k] ?? 0) + n);
  for (const r of rows) {
    const x = r.facets!;
    const n = r.n ?? 1;
    if (x.level) add(`lv:${x.level}`, n);
    for (const k of x.kinds) add(`kd:${k}`, n);
    for (const a of x.areas) add(`ar:${a}`, n);
    for (const s of x.sectors) add(`sc:${s}`, n);
    if (x.support) add("sp:1", n);
    if (x.ad === "no") add("vs:no", n);
  }
  for (const c of cities) add(cityKey(c.city), c.n);
  return est;
}

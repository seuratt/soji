import type { Prisma } from "@/generated/prisma-world";
import { wdb } from "@/lib/world/db";
import { readSnapshot } from "@/lib/world/queries";
import { worldOnVps } from "@/lib/world/store";

/**
 * Tech & Startups city hubs (ticket SEO-24): /jobs/tech-startups/city/{city}, "Startup jobs in {city} — remote, hybrid and
 * on-site". A hub lists the open roles of the startup boards (Greenhouse, Lever, Ashby) in the city, plus Tech & Startups
 * remote roles whose location names it. Both live in the Worldwide database (remote Tech roles are mirrored there), so one
 * table answers. A city is public with 10+ roles (spec), and indexed by the same rule; fewer than that keeps it noindex.
 */
export const CITY_MIN_ROLES = 10;
export const CITY_HUB_LIMIT = 60;
export const CITY_HUB_BASE = "/jobs/tech-startups/city";
/** Boards of startups and tech companies (Workday is mostly large employers). */
export const STARTUP_SOURCES = ["greenhouse", "lever", "ashby"];

import { CITIES, type City } from "./city-list";

export { CITIES, type City };

const BY_SLUG = new Map(CITIES.map((c) => [c.slug, c]));
export const cityBySlug = (slug: string) => BY_SLUG.get(slug) ?? null;
export const cityName = (c: City, locale: string) => c.names?.[locale] ?? c.name;
export const cityHubPath = (slug: string) => `${CITY_HUB_BASE}/${slug}`;

const escapeRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const wordRe = (c: City) => new RegExp(`(^|[^\\p{L}])(${c.match.map(escapeRe).join("|")})($|[^\\p{L}])`, "iu");
const RE = new Map(CITIES.map((c) => [c.slug, wordRe(c)]));

/** The city a role is in, by its location line and countries; a role in several hub cities counts in each. */
export function citiesOf(location: string, countries: unknown): string[] {
  const codes = Array.isArray(countries) ? countries.filter((x): x is string => typeof x === "string").map((x) => x.toUpperCase()) : [];
  const known = codes.length > 0 && !codes.includes("WORLDWIDE");
  return CITIES.filter((c) => RE.get(c.slug)!.test(location) && !c.not?.test(location) && (!known || codes.includes(c.country))).map((c) => c.slug);
}

type Row = { id: string; location: string; countries: Prisma.JsonValue; workMode: string; area: string; postedAt: Date | null; firstSeenAt: Date; lastSeenAt: Date };
type CityIndex = Map<string, Row[]>;
let cache: { at: number; v: CityIndex } | null = null;
let inflight: Promise<CityIndex> | null = null;

/** Open startup-board and remote Tech roles per hub city, newest first. One read for all cities, kept 10 minutes, one at a time. */
export async function cityIndex(): Promise<CityIndex> {
  if (cache && Date.now() - cache.at < 600_000) return cache.v;
  inflight ??= readCityIndex().finally(() => { inflight = null; });
  // A stale index is served while the new read runs (several page requests used to start one read each).
  return cache ? cache.v : inflight;
}

async function readCityIndex(): Promise<CityIndex> {
  const rows = await wdb().worldJob.findMany({
    where: {
      closedAt: null,
      OR: [{ techSlug: { not: null } }, { source: { in: STARTUP_SOURCES } }],
      AND: [{ OR: CITIES.flatMap((c) => c.match.map((m) => ({ location: { contains: m } }))) }],
    },
    select: { id: true, location: true, countries: true, workMode: true, area: true, postedAt: true, firstSeenAt: true, lastSeenAt: true },
  });
  const v: CityIndex = new Map(CITIES.map((c) => [c.slug, []]));
  for (const r of rows) for (const slug of citiesOf(r.location, r.countries)) v.get(slug)!.push(r);
  const t = (r: Row) => (r.postedAt ?? r.firstSeenAt).getTime();
  for (const list of v.values()) list.sort((a, b) => t(b) - t(a));
  cache = { at: Date.now(), v };
  return v;
}

/** What the hub pages need per city: totals, newest ids, counts per work mode and area, newest check. */
export type CitySummary = { total: number; ids: string[]; modes: Record<string, number>; areas: Record<string, number>; updatedAt: string | null };

export function summarizeCities(idx: CityIndex): Record<string, CitySummary> {
  const out: Record<string, CitySummary> = {};
  for (const [slug, list] of idx) {
    const count = (k: "workMode" | "area") => {
      const m: Record<string, number> = {};
      for (const r of list) m[r[k]] = (m[r[k]] ?? 0) + 1;
      return m;
    };
    const newest = list.reduce((m, r) => Math.max(m, r.lastSeenAt.getTime()), 0);
    out[slug] = { total: list.length, ids: list.slice(0, CITY_HUB_LIMIT).map((r) => r.id), modes: count("workMode"), areas: count("area"), updatedAt: newest ? new Date(newest).toISOString() : null };
  }
  return out;
}

/** Built by scripts/world-snapshots.ts on the VPS store (`snap:cities`); elsewhere from the index read above. */
export const computeCitySummaries = async () => summarizeCities(await readCityIndex());

async function citySummaries(): Promise<Record<string, CitySummary>> {
  // On the VPS store the read above scans millions of rows (several minutes): pages only read the snapshot (2026-12-01).
  if (worldOnVps()) return readSnapshot<Record<string, CitySummary>>("cities", {});
  return summarizeCities(await cityIndex());
}

/** Cities with their open role counts, most first. */
export async function cityCounts() {
  const sums = await citySummaries();
  return CITIES.map((c) => ({ city: c, n: sums[c.slug]?.total ?? 0 })).sort((a, b) => b.n - a.n);
}

/** One hub: newest roles (cards), totals per work mode and area, newest check date. */
export async function cityHub(slug: string) {
  const sum = (await citySummaries())[slug];
  const ids = sum?.ids ?? [];
  const rows = ids.length
    ? await wdb().worldJob.findMany({
        where: { id: { in: ids } },
        select: { id: true, slug: true, techSlug: true, title: true, company: true, location: true, workMode: true, summary: true, lastSeenAt: true, salaryMin: true, salaryMax: true, salaryCurrency: true, salaryPeriod: true, visa: true },
      })
    : [];
  const order = new Map(ids.map((id, i) => [id, i]));
  rows.sort((a, b) => order.get(a.id)! - order.get(b.id)!);
  return { total: sum?.total ?? 0, jobs: rows, modes: sum?.modes ?? {}, areas: sum?.areas ?? {}, updatedAt: sum?.updatedAt ? new Date(sum.updatedAt) : null };
}

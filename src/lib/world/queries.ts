import type { Prisma } from "@/generated/prisma-world";
import { wdb } from "./db";
import { gunz, WORK_MODES, type WorkMode } from "./store";

export const WORLD_PAGE_SIZE = 30;
/** Deepest page reachable by paging (filters reach the rest; the sitemap lists every role). */
export const WORLD_MAX_PAGE = 500;

export type WorldFilters = { q: string; mode?: WorkMode; country?: string; area?: string; region?: string; loc?: string };

const cardSelect = { id: true, slug: true, techSlug: true, title: true, company: true, location: true, workMode: true, salary: true, summary: true, postedAt: true, firstSeenAt: true, lastSeenAt: true } as const;

export function worldWhere(f: WorldFilters): Prisma.WorldJobWhereInput {
  const term = f.q.trim().slice(0, 80);
  const loc = f.loc?.trim().slice(0, 60);
  const and: Prisma.WorldJobWhereInput[] = [];
  if (term) and.push({ OR: [{ title: { contains: term } }, { company: { contains: term } }] });
  if (loc) and.push({ location: { contains: loc } });
  // A worldwide remote role is open to every region.
  if (f.region) and.push({ OR: [{ regions: { contains: `,${f.region},` } }, { regions: { contains: ",WW," } }] });
  return {
    closedAt: null,
    ...(f.mode && { workMode: f.mode }),
    ...(f.country && { country: f.country }),
    ...(f.area && { area: f.area }),
    ...(and.length && { AND: and }),
  };
}

/** Counts of a filtered list, kept 5 minutes (a count over hundreds of thousands of rows is the slow part of a page). */
const counts = new Map<string, { at: number; n: number }>();
async function countCached(where: Prisma.WorldJobWhereInput) {
  const key = JSON.stringify(where);
  const hit = counts.get(key);
  if (hit && Date.now() - hit.at < 300_000) return hit.n;
  const n = await wdb().worldJob.count({ where });
  if (counts.size > 500) counts.clear();
  counts.set(key, { at: Date.now(), n });
  return n;
}

/** Open roles in the whole section, from the same 5-minute cache as the unfiltered list (so both show one number). */
export const openWorldCount = () => countCached(worldWhere({ q: "" }));

export async function listWorldJobs(f: WorldFilters, page: number) {
  const where = worldWhere(f);
  const [total, jobs] = await Promise.all([
    countCached(where),
    wdb().worldJob.findMany({ where, select: cardSelect, orderBy: [{ postedAt: "desc" }, { firstSeenAt: "desc" }], skip: (page - 1) * WORLD_PAGE_SIZE, take: WORLD_PAGE_SIZE }),
  ]);
  return { total, jobs, totalPages: Math.min(WORLD_MAX_PAGE, Math.max(1, Math.ceil(total / WORLD_PAGE_SIZE))) };
}

export type WorldFacets = { mode: Record<string, number>; country: { code: string; n: number }[]; area: Record<string, number>; region: Record<string, number> };
let facetCache: { at: number; v: WorldFacets } | null = null;

/** Open roles per work mode, country (top 60), area and region, for the filter menus. Kept 10 minutes. */
export async function worldFacetCounts(): Promise<WorldFacets> {
  if (facetCache && Date.now() - facetCache.at < 600_000) return facetCache.v;
  const db = wdb();
  const where = { closedAt: null };
  const [modes, countries, areas, regionRows] = await Promise.all([
    db.worldJob.groupBy({ by: ["workMode"], where, _count: true }),
    db.worldJob.groupBy({ by: ["country"], where: { ...where, country: { not: "" } }, _count: true, orderBy: { _count: { country: "desc" } }, take: 60 }),
    db.worldJob.groupBy({ by: ["area"], where, _count: true }),
    db.worldJob.groupBy({ by: ["regions"], where, _count: true }),
  ]);
  const region: Record<string, number> = {};
  const ww = regionRows.filter((r) => r.regions.includes(",WW,")).reduce((n, r) => n + r._count, 0);
  for (const r of regionRows) for (const code of r.regions.split(",").filter(Boolean)) if (code !== "WW") region[code] = (region[code] ?? 0) + r._count;
  for (const code of Object.keys(region)) region[code] += ww;
  region.WW = ww;
  const v: WorldFacets = {
    mode: Object.fromEntries(WORK_MODES.map((m) => [m, modes.find((x) => x.workMode === m)?._count ?? 0])),
    country: countries.map((c) => ({ code: c.country, n: c._count })),
    area: Object.fromEntries(areas.map((a) => [a.area, a._count])),
    region,
  };
  facetCache = { at: Date.now(), v };
  return v;
}

let lastChecked: { at: number; v: Date | null } | null = null;
/** When the newest open role was last confirmed on the company's site (SEO-08 "Updated"). Kept 10 minutes. */
export async function worldLastChecked(): Promise<Date | null> {
  if (lastChecked && Date.now() - lastChecked.at < 600_000) return lastChecked.v;
  const r = await wdb().worldJob.aggregate({ where: { closedAt: null }, _max: { lastSeenAt: true } });
  lastChecked = { at: Date.now(), v: r._max.lastSeenAt };
  return lastChecked.v;
}

/** One role with its description unpacked; null when unknown. */
export async function getWorldJob(slug: string) {
  const row = await wdb().worldJob.findUnique({ where: { slug } });
  if (!row) return null;
  const { descZ, ...rest } = row;
  return { ...rest, description: gunz(descZ) };
}

export const WORLD_SITEMAP_SIZE = 40_000;

/** Open roles with their own page (not the mirrored remote ones), for sitemap file `n` (0-based), ordered by id. */
export const worldSitemapPage = (n: number) =>
  wdb().worldJob.findMany({ where: { closedAt: null, techSlug: null }, select: { slug: true, lastSeenAt: true }, orderBy: { id: "asc" }, skip: n * WORLD_SITEMAP_SIZE, take: WORLD_SITEMAP_SIZE });

/** How many sitemap files the roles need. */
export const worldSitemapFiles = async () => Math.ceil((await wdb().worldJob.count({ where: { closedAt: null, techSlug: null } })) / WORLD_SITEMAP_SIZE);

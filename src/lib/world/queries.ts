import { canonicalCode, storedCodesOf } from "@/lib/location";
import type { Prisma } from "@/generated/prisma-world";
import { wdb } from "./db";
import { gunz, WORK_MODES, type WorkMode } from "./store";
import type { OfficeDayBucket } from "./filter-copy";

export const WORLD_PAGE_SIZE = 30;
/** Deepest page reachable by paging (filters reach the rest; the sitemap lists every role). */
export const WORLD_MAX_PAGE = 500;

export type WorldFilters = { q: string; mode?: WorkMode; country?: string; area?: string; region?: string; loc?: string; visa?: "yes"; salary?: boolean; days?: OfficeDayBucket };

const cardSelect = { id: true, slug: true, techSlug: true, title: true, company: true, location: true, workMode: true, salary: true, visa: true, salaryMin: true, salaryMax: true, salaryCurrency: true, salaryPeriod: true, officeDays: true, summary: true, postedAt: true, firstSeenAt: true, lastSeenAt: true } as const;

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
    // Rows not yet backfilled may still carry an old code for the same country ("FX" for France).
    ...(f.country && { country: { in: storedCodesOf(f.country) } }),
    ...(f.area && { area: f.area }),
    ...(f.visa && { visa: f.visa }),
    ...(f.salary && { salaryMin: { not: null } }),
    ...(f.days && { officeDays: f.days === "1-2" ? { in: [1, 2] } : f.days === "3" ? 3 : { gte: 4 } }),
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

/** Counts per country with old codes folded into the current one ("FX" into "FR"), most first. */
function mergeCodes(rows: { code: string; n: number }[]) {
  const m = new Map<string, number>();
  for (const r of rows) m.set(canonicalCode(r.code), (m.get(canonicalCode(r.code)) ?? 0) + r.n);
  return [...m.entries()].map(([code, n]) => ({ code, n })).sort((a, b) => b.n - a.n);
}

export type WorldFacets = { mode: Record<string, number>; country: { code: string; n: number }[]; area: Record<string, number>; region: Record<string, number>; visa: number; salary: number; days: Record<OfficeDayBucket, number> };
let facetCache: { at: number; v: WorldFacets } | null = null;

/** Open roles per work mode, country (top 60), area and region, for the filter menus. Kept 10 minutes. */
export async function worldFacetCounts(): Promise<WorldFacets> {
  if (facetCache && Date.now() - facetCache.at < 600_000) return facetCache.v;
  const db = wdb();
  const where = { closedAt: null };
  const [modes, countries, areas, regionRows, visa, salary, dayRows] = await Promise.all([
    db.worldJob.groupBy({ by: ["workMode"], where, _count: true }),
    db.worldJob.groupBy({ by: ["country"], where: { ...where, country: { not: "" } }, _count: true, orderBy: { _count: { country: "desc" } }, take: 60 }),
    db.worldJob.groupBy({ by: ["area"], where, _count: true }),
    db.worldJob.groupBy({ by: ["regions"], where, _count: true }),
    db.worldJob.count({ where: { ...where, visa: "yes" } }),
    db.worldJob.count({ where: { ...where, salaryMin: { not: null } } }),
    db.worldJob.groupBy({ by: ["officeDays"], where: { ...where, officeDays: { not: null } }, _count: true }),
  ]);
  const dayCount = (ok: (n: number) => boolean) => dayRows.filter((r) => r.officeDays !== null && ok(r.officeDays)).reduce((n, r) => n + r._count, 0);
  const region: Record<string, number> = {};
  const ww = regionRows.filter((r) => r.regions.includes(",WW,")).reduce((n, r) => n + r._count, 0);
  for (const r of regionRows) for (const code of r.regions.split(",").filter(Boolean)) if (code !== "WW") region[code] = (region[code] ?? 0) + r._count;
  for (const code of Object.keys(region)) region[code] += ww;
  region.WW = ww;
  const v: WorldFacets = {
    mode: Object.fromEntries(WORK_MODES.map((m) => [m, modes.find((x) => x.workMode === m)?._count ?? 0])),
    country: mergeCodes(countries.map((c) => ({ code: c.country, n: c._count }))),
    area: Object.fromEntries(areas.map((a) => [a.area, a._count])),
    region,
    visa,
    salary,
    days: { "1-2": dayCount((n) => n <= 2), "3": dayCount((n) => n === 3), "4+": dayCount((n) => n >= 4) },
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

/** Hubs list at most this many roles; the rest are one click away in the filtered list. */
export const VISA_HUB_LIMIT = 60;
let visaCountryCache: { at: number; v: { code: string; n: number }[] } | null = null;

/** Open roles whose posting offers visa sponsorship, per country (most first), for the hubs, their links and the sitemap. Kept 10 minutes. */
export async function worldVisaCountries(): Promise<{ code: string; n: number }[]> {
  if (visaCountryCache && Date.now() - visaCountryCache.at < 600_000) return visaCountryCache.v;
  const rows = await wdb().worldJob.groupBy({ by: ["country"], where: { closedAt: null, visa: "yes", country: { not: "" } }, _count: true, orderBy: { _count: { country: "desc" } } });
  const v = mergeCodes(rows.map((r) => ({ code: r.country, n: r._count })));
  visaCountryCache = { at: Date.now(), v };
  return v;
}

/** One visa hub: newest roles in the country whose posting offers sponsorship, how many there are, their main areas and newest date. */
export async function worldVisaHub(country: string) {
  const where: Prisma.WorldJobWhereInput = { closedAt: null, visa: "yes", country: { in: storedCodesOf(country) } };
  const [total, jobs, areas, latest] = await Promise.all([
    wdb().worldJob.count({ where }),
    wdb().worldJob.findMany({ where, select: cardSelect, orderBy: [{ postedAt: "desc" }, { firstSeenAt: "desc" }], take: VISA_HUB_LIMIT }),
    wdb().worldJob.groupBy({ by: ["area"], where, _count: true, orderBy: { _count: { area: "desc" } } }),
    wdb().worldJob.aggregate({ where, _max: { lastSeenAt: true } }),
  ]);
  return { total, jobs, areas: areas.map((a) => ({ area: a.area, n: a._count })), updatedAt: latest._max.lastSeenAt };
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

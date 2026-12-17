import { UNVALIDATED_SOURCES } from "@/lib/role-pages-noindex";
import { createHash } from "node:crypto";
import { boardCountry, boardCountryCache, companyCountryOf } from "@/lib/geo/company-country";
import { visibleCountries } from "@/lib/geo/guard";
import { canonicalCode, storedCodesOf } from "@/lib/location";
import type { Prisma } from "@/generated/prisma-world";
import { wdb, worldEnabled } from "./db";
import { gunz, WORK_MODES, worldOnVps, type WorkMode } from "./store";
import type { OfficeDayBucket } from "./filter-copy";

export const WORLD_PAGE_SIZE = 30;
/** Deepest page reachable by paging (filters reach the rest; the sitemap lists every role). */
export const WORLD_MAX_PAGE = 500;

export type WorldFilters = { q: string; mode?: WorkMode; country?: string; area?: string; region?: string; loc?: string; visa?: "yes"; salary?: boolean; days?: OfficeDayBucket };

const cardSelect = { id: true, slug: true, techSlug: true, title: true, company: true, location: true, workMode: true, salary: true, visa: true, salaryMin: true, salaryMax: true, salaryCurrency: true, salaryPeriod: true, officeDays: true, summary: true, postedAt: true, firstSeenAt: true, lastSeenAt: true } as const;

/** "+senior* +nurse*" for MATCH … IN BOOLEAN MODE, or null when no word is long enough for the index (3 letters, InnoDB). */
export function ftWords(term: string): string | null {
  const words = term.toLowerCase().normalize("NFKC").split(/[^\p{L}\p{N}]+/u).filter((w) => w.length >= 3).slice(0, 6);
  return words.length ? words.map((w) => `+${w}*`).join(" ") : null;
}

/** Most rows a word search reads from the FULLTEXT index on the VPS store (see searchIds). */
export const SEARCH_CAP = 2000;
const searchCache = new Map<string, { at: number; ids: string[] }>();

/**
 * Ids of rows whose title or company has every word, from the combined FULLTEXT index (title, company), on the VPS store.
 * Prisma's `title: { search }` OR `company: { search }` needs one FULLTEXT index per column and, without them, scanned all
 * 5M rows (2026-12-01, every search hit the 12 s limit). Sorting all matches by date is also too slow for common words, so
 * the index gives up to SEARCH_CAP matches in its own order and the list sorts those by date. Kept 10 minutes per term.
 */
export async function searchIds(words: string): Promise<string[]> {
  const hit = searchCache.get(words);
  if (hit && Date.now() - hit.at < 600_000) return hit.ids;
  const rows = await wdb().$queryRawUnsafe<{ id: string }[]>(
    // The site's database user stops statements at 12 s; one index read for common words can take longer under load, so
    // this statement alone may run 25 s (MariaDB SET STATEMENT … FOR). The result is cached, so a term pays it once.
    "SET STATEMENT max_statement_time=25 FOR SELECT `id` FROM `WorldJob` WHERE MATCH(`title`, `company`) AGAINST (? IN BOOLEAN MODE) LIMIT " + SEARCH_CAP,
    words,
  );
  const ids = rows.map((r) => r.id);
  if (searchCache.size > 500) searchCache.clear();
  searchCache.set(words, { at: Date.now(), ids });
  return ids;
}

export function worldWhere(f: WorldFilters, ids?: string[]): Prisma.WorldJobWhereInput {
  const term = f.q.trim().slice(0, 80);
  const loc = f.loc?.trim().slice(0, 60);
  const and: Prisma.WorldJobWhereInput[] = [];
  if (term && ids) and.push({ id: { in: ids } });
  else if (term) {
    // Word search through the FULLTEXT indexes (a LIKE '%term%' scans every row, too slow at millions of roles). Each word of
    // 3+ letters must appear, as a prefix ("nurs" finds "nurse"); shorter terms ("QA", "UX") fall back to a plain match.
    const words = worldOnVps() ? ftWords(term) : null;
    and.push(words ? { OR: [{ title: { search: words } }, { company: { search: words } }] } : { OR: [{ title: { contains: term } }, { company: { contains: term } }] });
  }
  if (loc) {
    const placeWords = worldOnVps() ? ftWords(loc) : null;
    and.push(placeWords ? { location: { search: placeWords } } : { location: { contains: loc } });
  }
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

/**
 * Counts of a filtered list. A count over millions of rows takes seconds, so a page never waits for one it already knows:
 * the last value (this process's memory, then the shared row in WorldCrawlState written by any process or by the cron's
 * warmWorldCounts) is served at once and refreshed in the background when older than COUNT_FRESH_MS. Only a count nobody
 * has asked for yet is computed while the page waits.
 */
const COUNT_FRESH_MS = 10 * 60_000;
const VPS_RECOUNT_MS = 2 * 3_600_000;
const counts = new Map<string, { at: number; n: number }>();
const refreshing = new Map<string, Promise<number>>();
const countKey = (where: Prisma.WorldJobWhereInput) => `count:${createHash("sha1").update(JSON.stringify(where)).digest("hex").slice(0, 26)}`;

/**
 * At most 3 counts at once on the VPS store (each can scan millions of rows): crawlers walking filter combinations used to
 * take every pool connection with counts and the whole section failed (2026-12-01). A count that waits COUNT_WAIT_MS for a slot
 * fails its own request only. Waiting holds no connection.
 */
const COUNT_SLOTS = 3;
/** How long a count waits for a slot before its request fails (was 20 s; waiting requests piled up on 2026-12-05). */
const COUNT_WAIT_MS = 2_000;
let countsRunning = 0;
const countQueue: (() => void)[] = [];
async function countSlot(): Promise<() => void> {
  if (!worldOnVps()) return () => {};
  if (countsRunning >= COUNT_SLOTS) {
    await new Promise<void>((resolve, reject) => {
      const go = () => { clearTimeout(timer); resolve(); };
      const timer = setTimeout(() => { const i = countQueue.indexOf(go); if (i >= 0) countQueue.splice(i, 1); reject(new Error("world count queue full")); }, COUNT_WAIT_MS);
      countQueue.push(go);
    });
  }
  countsRunning++;
  return () => { countsRunning--; countQueue.shift()?.(); };
}

/**
 * Most rows a count reads for a filter mix the snapshot script does not warm (2+ filters, area, region, place or office days).
 * A crawler walking those mixes made every visit a full count of millions of rows (2026-12-03/04, the site stopped answering);
 * capped, a count stops after COUNT_CAP matches and the page says "10,000+". Those lists are blocked in robots.txt, so this
 * never touches an indexable page.
 */
export const COUNT_CAP = 10_000;

/** True when a list's count should be capped: a filter mix the snapshots do not warm, on the VPS store. */
export function capsCount(f: WorldFilters): boolean {
  if (!worldOnVps() || f.q.trim()) return false;
  const dims = [f.mode, f.country, f.area, f.region, f.loc?.trim(), f.visa, f.salary, f.days].filter(Boolean).length;
  return dims >= 2 || !!(f.area || f.region || f.loc?.trim() || f.days);
}

async function computeCount(key: string, where: Prisma.WorldJobWhereInput, cap?: number): Promise<number> {
  const running = refreshing.get(key);
  if (running) return running;
  const p = (async () => {
    const release = await countSlot();
    let n: number;
    try { n = cap ? await wdb().worldJob.count({ where, take: cap }) : await wdb().worldJob.count({ where }); } finally { release(); }
    const at = new Date();
    if (counts.size > 2000) counts.clear();
    counts.set(key, { at: at.getTime(), n });
    await wdb().worldCrawlState.upsert({ where: { source: key }, create: { source: key, cursor: n, lastRunAt: at }, update: { cursor: n, lastRunAt: at } }).catch(() => {});
    return n;
  })().finally(() => refreshing.delete(key));
  refreshing.set(key, p);
  return p;
}

export async function countCached(where: Prisma.WorldJobWhereInput, cap?: number): Promise<number> {
  const key = countKey(where);
  let hit = counts.get(key);
  if (!hit) {
    const row = await wdb().worldCrawlState.findUnique({ where: { source: key }, select: { cursor: true, lastRunAt: true } }).catch(() => null);
    if (row?.lastRunAt) { hit = { at: row.lastRunAt.getTime(), n: row.cursor }; counts.set(key, hit); }
  }
  if (!hit) return computeCount(key, where, cap);
  if (Date.now() - hit.at > COUNT_FRESH_MS) {
    // On the VPS store the snapshot script refreshes the common counts every 10 minutes (warmWorldCounts): read its row
    // back (one primary-key lookup) and recount here only a filter it does not warm, once its count is 2 hours old (a snapshot
    // run takes about 15 minutes at 4M rows while imports run).
    if (worldOnVps()) void rereadCount(key, where, hit, cap).catch(() => {});
    else void computeCount(key, where, cap).catch(() => {});
  }
  return hit.n;
}

async function rereadCount(key: string, where: Prisma.WorldJobWhereInput, hit: { at: number; n: number }, cap?: number) {
  const row = await wdb().worldCrawlState.findUnique({ where: { source: key }, select: { cursor: true, lastRunAt: true } });
  const at = row?.lastRunAt?.getTime() ?? 0;
  if (row && at > hit.at) { counts.set(key, { at, n: row.cursor }); return; }
  if (Date.now() - Math.max(at, hit.at) > VPS_RECOUNT_MS) await computeCount(key, where, cap);
  else counts.set(key, { at: Date.now() - COUNT_FRESH_MS / 2, n: hit.n }); // look again in 5 minutes, not on every request
}

/** The counts most pages ask for, refreshed by the world-jobs cron so no visitor waits for them. */
export async function warmWorldCounts(topCountries: string[]): Promise<number> {
  const filters: WorldFilters[] = [
    { q: "" }, { q: "", salary: true }, { q: "", visa: "yes" },
    ...WORK_MODES.map((mode) => ({ q: "", mode })),
    ...topCountries.map((country) => ({ q: "", country })),
  ];
  let n = 0;
  for (const f of filters) {
    const where = worldWhere(f);
    const key = countKey(where);
    const hit = counts.get(key);
    if (hit && Date.now() - hit.at < COUNT_FRESH_MS / 2) continue;
    await computeCount(key, where);
    n++;
  }
  return n;
}

/** Open roles in the whole section, from the same 5-minute cache as the unfiltered list (so both show one number). */
export const openWorldCount = () => countCached(worldWhere({ q: "" }));

/**
 * Open roles in the whole section, read only from the cached count (memory or its WorldCrawlState row, one primary-key lookup).
 * Never counts: for pages outside the section (the /pro figures), where a cold cache must give null, not a table scan.
 */
export async function openWorldCountCached(): Promise<number | null> {
  const key = countKey(worldWhere({ q: "" }));
  const hit = counts.get(key);
  if (hit) return hit.n;
  const row = await wdb().worldCrawlState.findUnique({ where: { source: key }, select: { cursor: true, lastRunAt: true } }).catch(() => null);
  if (!row?.lastRunAt) return null;
  counts.set(key, { at: row.lastRunAt.getTime(), n: row.cursor });
  return row.cursor;
}

/**
 * Onda 2 · Open Worldwide roles of the section's own, without the Tech & Startups mirrors (techSlug set, world/mirror.ts), so
 * the site's grand total never counts a Tech role twice (site-numbers.ts). On the VPS store this is only the `snap:ownOpen` row
 * written by scripts/world-snapshots.ts (a page never counts there); off the VPS it is counted here and kept 10 minutes.
 */
export type WorldOwnOpen = { n: number; at: string };
export async function computeWorldOwnOpen(): Promise<WorldOwnOpen> {
  return { n: await wdb().worldJob.count({ where: { closedAt: null, techSlug: null } }), at: new Date().toISOString() };
}
let ownOpenLocal: { at: number; v: WorldOwnOpen } | null = null;
export async function worldOwnOpenCached(): Promise<WorldOwnOpen | null> {
  if (worldOnVps()) return readSnapshot<WorldOwnOpen | null>("ownOpen", null);
  if (ownOpenLocal && Date.now() - ownOpenLocal.at < 600_000) return ownOpenLocal.v;
  const v = await computeWorldOwnOpen();
  ownOpenLocal = { at: Date.now(), v };
  return v;
}

export async function listWorldJobs(f: WorldFilters, page: number) {
  const words = f.q.trim() && worldOnVps() ? ftWords(f.q.trim().slice(0, 80)) : null;
  const ids = words ? await searchIds(words) : undefined;
  const where = worldWhere(f, ids);
  const cap = capsCount(f) ? COUNT_CAP : undefined;
  const [total, jobs] = await Promise.all([
    countCached(where, cap),
    wdb().worldJob.findMany({ where, select: cardSelect, orderBy: [{ postedAt: "desc" }, { firstSeenAt: "desc" }], skip: (page - 1) * WORLD_PAGE_SIZE, take: WORLD_PAGE_SIZE }),
  ]);
  // A search that filled the cap has more matches than it read: the page says "2000+" rather than a smaller exact number.
  const capped = (!!ids && ids.length >= SEARCH_CAP) || (!!cap && total >= cap);
  return { total, capped, jobs, totalPages: Math.min(WORLD_MAX_PAGE, Math.max(1, Math.ceil(total / WORLD_PAGE_SIZE))) };
}

/** Counts per country with old codes folded into the current one ("FX" into "FR"), most first. */
function mergeCodes(rows: { code: string; n: number }[]) {
  const m = new Map<string, number>();
  for (const r of rows) m.set(canonicalCode(r.code), (m.get(canonicalCode(r.code)) ?? 0) + r.n);
  return [...m.entries()].map(([code, n]) => ({ code, n })).sort((a, b) => b.n - a.n);
}

export type WorldFacets = { mode: Record<string, number>; country: { code: string; n: number }[]; countryAll?: { code: string; n: number }[]; area: Record<string, number>; region: Record<string, number>; visa: number; salary: number; days: Record<OfficeDayBucket, number> };
let facetCache: { at: number; v: WorldFacets } | null = null;

/**
 * Snapshots: on the VPS store (millions of rows) the filter counts, visa countries and last check are whole-table scans of
 * 10 s or more each. Run from a page they held every pool connection and the page failed (2026-11-30, /jobs/worldwide 404).
 * There, scripts/world-snapshots.ts computes them every 10 minutes into WorldCrawlState rows `snap:<name>`; pages only read
 * that row (one primary-key lookup) and never compute. A missing or unreadable snapshot gives the fallback, never an error.
 */
const snapMem = new Map<string, { at: number; v: unknown }>();
export async function readSnapshot<T>(name: string, fallback: T): Promise<T> {
  const mem = snapMem.get(name);
  if (mem && Date.now() - mem.at < 60_000) return mem.v as T;
  try {
    const row = await wdb().worldCrawlState.findUnique({ where: { source: `snap:${name}` }, select: { data: true } });
    if (row?.data) {
      const v = JSON.parse(row.data) as T;
      snapMem.set(name, { at: Date.now(), v });
      return v;
    }
  } catch (e) {
    console.error("[world] snapshot read failed", name, e instanceof Error ? e.message.slice(0, 120) : "error");
  }
  return mem ? (mem.v as T) : fallback;
}
export async function writeSnapshot(name: string, v: unknown) {
  const data = JSON.stringify(v);
  await wdb().worldCrawlState.upsert({ where: { source: `snap:${name}` }, create: { source: `snap:${name}`, data, lastRunAt: new Date() }, update: { data, lastRunAt: new Date() } });
  snapMem.set(name, { at: Date.now(), v: JSON.parse(data) });
}
export const EMPTY_FACETS: WorldFacets = { mode: { remote: 0, hybrid: 0, onsite: 0 }, country: [], area: {}, region: {}, visa: 0, salary: 0, days: { "1-2": 0, "3": 0, "4+": 0 } };

let facetRefresh: Promise<WorldFacets> | null = null;
/** Facet counts with the suspicious country codes left out (geo/guard.ts: VA, NC, BW… until the backfill). */
export async function worldFacetCounts(): Promise<WorldFacets> {
  const f = await rawFacetCounts();
  return { ...f, country: visibleCountries(f.country) };
}

/** Facet counts, served from the last value and refreshed in the background when older than 10 minutes. */
async function rawFacetCounts(): Promise<WorldFacets> {
  if (worldOnVps()) return readSnapshot("facets", EMPTY_FACETS);
  if (facetCache) {
    if (Date.now() - facetCache.at > 600_000 && !facetRefresh) facetRefresh = computeFacets().finally(() => { facetRefresh = null; });
    return facetCache.v;
  }
  facetRefresh ??= computeFacets().finally(() => { facetRefresh = null; });
  return facetRefresh;
}

/** Open roles per work mode, country (top 60), area and region, for the filter menus. */
export async function computeFacets(): Promise<WorldFacets> {
  const db = wdb();
  const where = { closedAt: null };
  const [modes, countries, areas, regionRows, visa, salary, dayRows] = await Promise.all([
    db.worldJob.groupBy({ by: ["workMode"], where, _count: true }),
    // Every country (the same grouping the top 60 needed): the Worldwide country hubs and their A–Z read `countryAll`.
    db.worldJob.groupBy({ by: ["country"], where: { ...where, country: { not: "" } }, _count: true, orderBy: { _count: { country: "desc" } } }),
    db.worldJob.groupBy({ by: ["area"], where, _count: true }),
    db.worldJob.groupBy({ by: ["regions"], where, _count: true }),
    db.worldJob.count({ where: { ...where, visa: "yes" } }),
    db.worldJob.count({ where: { ...where, salaryMin: { not: null } } }),
    db.worldJob.groupBy({ by: ["officeDays"], where: { ...where, officeDays: { not: null } }, _count: true }),
  ]);
  const allCountries = mergeCodes(countries.map((c) => ({ code: c.country, n: c._count })));
  const dayCount = (ok: (n: number) => boolean) => dayRows.filter((r) => r.officeDays !== null && ok(r.officeDays)).reduce((n, r) => n + r._count, 0);
  const region: Record<string, number> = {};
  const ww = regionRows.filter((r) => r.regions.includes(",WW,")).reduce((n, r) => n + r._count, 0);
  for (const r of regionRows) for (const code of r.regions.split(",").filter(Boolean)) if (code !== "WW") region[code] = (region[code] ?? 0) + r._count;
  for (const code of Object.keys(region)) region[code] += ww;
  region.WW = ww;
  const v: WorldFacets = {
    mode: Object.fromEntries(WORK_MODES.map((m) => [m, modes.find((x) => x.workMode === m)?._count ?? 0])),
    country: allCountries.slice(0, 60),
    countryAll: allCountries,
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
  if (worldOnVps()) {
    const iso = await readSnapshot<string | null>("lastChecked", null);
    return iso ? new Date(iso) : null;
  }
  if (lastChecked && Date.now() - lastChecked.at < 600_000) return lastChecked.v;
  const v = await computeLastChecked();
  lastChecked = { at: Date.now(), v };
  return v;
}
export async function computeLastChecked(): Promise<Date | null> {
  const r = await wdb().worldJob.aggregate({ where: { closedAt: null }, _max: { lastSeenAt: true } });
  return r._max.lastSeenAt;
}

/** Hubs list at most this many roles; the rest are one click away in the filtered list. */
export const VISA_HUB_LIMIT = 60;
let visaCountryCache: { at: number; v: { code: string; n: number }[] } | null = null;

/** Open roles whose posting offers visa sponsorship, per country (most first), for the hubs, their links and the sitemap. Kept 10 minutes. */
export async function worldVisaCountries(): Promise<{ code: string; n: number }[]> {
  return visibleCountries(await rawVisaCountries(), { visa: true });
}
async function rawVisaCountries(): Promise<{ code: string; n: number }[]> {
  if (worldOnVps()) return readSnapshot<{ code: string; n: number }[]>("visaCountries", []);
  if (visaCountryCache && Date.now() - visaCountryCache.at < 600_000) return visaCountryCache.v;
  const v = await computeVisaCountries();
  visaCountryCache = { at: Date.now(), v };
  return v;
}
export async function computeVisaCountries(): Promise<{ code: string; n: number }[]> {
  const rows = await wdb().worldJob.groupBy({ by: ["country"], where: { closedAt: null, visa: "yes", country: { not: "" } }, _count: true, orderBy: { _count: { country: "desc" } } });
  return mergeCodes(rows.map((r) => ({ code: r.country, n: r._count })));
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
/** Board reads for worldEmployerCountry: in memory per board for 24 h, at most 3 at a time, skipped while the store is down or busy. */
const boardCountries = boardCountryCache({
  read: (board) => boardCountry(wdb() as unknown as Parameters<typeof boardCountry>[0], board, { mariadb: worldOnVps() }),
  available: () => worldEnabled(),
});

/**
 * The employer's country for a remote role's JobPosting only (company-country.ts): from the role's source or career-site
 * domain (no database), else the main country of its board's other on-site roles (cached per board). Null when unknown.
 */
export async function worldEmployerCountry(job: { source: string; board: string; url: string; applyUrl: string | null }): Promise<string | null> {
  const direct = companyCountryOf(job);
  if (direct) return direct;
  return boardCountries.get(job.board);
}

export async function getWorldJob(slug: string) {
  const row = await wdb().worldJob.findUnique({ where: { slug } });
  if (!row) return null;
  const { descZ, ...rest } = row;
  return { ...rest, description: gunz(descZ) };
}

export const WORLD_SITEMAP_SIZE = 40_000;
/** The last file also takes roles added since the starts were computed, up to the sitemap protocol's 50,000 URLs. */
const WORLD_SITEMAP_LAST_MAX = 50_000;
/** Avi "web" roles are never in the sitemap (role-pages-noindex UNVALIDATED_SOURCES). */
const sitemapWhere = { closedAt: null, techSlug: null, source: { notIn: [...UNVALIDATED_SOURCES] } } satisfies Prisma.WorldJobWhereInput;

/**
 * The first id of every sitemap file, computed on the VPS by scripts/world-snapshots.ts (snapshot `sitemapStarts`). With it a
 * file is an id range (a primary-key range read) instead of OFFSET n×40,000, which read up to 7M+ rows for the last files and,
 * with crawlers fetching them, held the site's connections (2026-12-03/04). Same files, same URLs, same order as the OFFSET
 * read at the time the starts were computed; roles closed since simply drop out of their file.
 */
export type SitemapStarts = { at: string; size: number; starts: string[] };

export async function computeSitemapStarts(): Promise<SitemapStarts> {
  const rows = await wdb().$queryRawUnsafe<{ id: string }[]>(
    `SELECT id FROM (SELECT id, ROW_NUMBER() OVER (ORDER BY id) AS rn FROM WorldJob WHERE closedAt IS NULL AND techSlug IS NULL) t WHERE MOD(rn - 1, ${WORLD_SITEMAP_SIZE}) = 0 ORDER BY id`,
  );
  return { at: new Date().toISOString(), size: WORLD_SITEMAP_SIZE, starts: rows.map((r) => r.id) };
}

async function sitemapStarts(): Promise<string[] | null> {
  const snap = await readSnapshot<SitemapStarts | null>("sitemapStarts", null);
  return snap && snap.size === WORLD_SITEMAP_SIZE && snap.starts.length ? snap.starts : null;
}

/** Open roles with their own page (not the mirrored remote ones), for sitemap file `n` (0-based), ordered by id. */
export async function worldSitemapPage(n: number) {
  const select = { slug: true, lastSeenAt: true } as const;
  const starts = await sitemapStarts();
  if (!starts) return wdb().worldJob.findMany({ where: sitemapWhere, select, orderBy: { id: "asc" }, skip: n * WORLD_SITEMAP_SIZE, take: WORLD_SITEMAP_SIZE });
  if (n < 0 || n >= starts.length) return [];
  const last = n === starts.length - 1;
  const id = last ? { gte: starts[n] } : { gte: starts[n], lt: starts[n + 1] };
  return wdb().worldJob.findMany({ where: { ...sitemapWhere, id }, select, orderBy: { id: "asc" }, take: last ? WORLD_SITEMAP_LAST_MAX : WORLD_SITEMAP_SIZE });
}

/** How many sitemap files the roles need. */
export async function worldSitemapFiles() {
  const starts = await sitemapStarts();
  if (starts) return starts.length;
  return Math.ceil((await countCached(sitemapWhere)) / WORLD_SITEMAP_SIZE);
}

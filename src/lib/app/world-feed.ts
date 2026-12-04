import { classifyTitle } from "@/lib/job-taxonomy";
import { wdb, worldEnabled, markWorldDown } from "@/lib/world/db";
import type { Prisma } from "@/generated/prisma-world";
import { expandRegions, type ProfilePrefs } from "@/lib/jobs/job-eligibility";
import { parseJobRef } from "./job-ref";
import { readFacts } from "@/lib/jobs/facts";
import { worldOnVps } from "@/lib/world/store";
import { ftWords } from "@/lib/world/queries";
import { cityKey, unpack } from "@/lib/world/app-facets";
import { FILTER_AREAS, JOB_LEVELS, jobAreas, jobFacets, jobLevel, jobSectors, payOf, type JobFacets, type JobFilters, type JobLevel } from "./job-filters";
import { SECTORS, WORK_TYPES } from "./profile-wizard";
import { jobWorkTypes } from "./job-work-types";

/**
 * APP-549 · Worldwide roles (hybrid and on-site, from the world database) in the App's job list, next to the SOJI (IA) and
 * Tech & Startups roles. Pedro, 30/11: one list with an "Origem" filter; everyone sees them; paid plans get the fits.
 *
 * The world database holds hundreds of thousands of roles, so the App never loads it whole: the candidates are filtered in
 * the database (open, not mirrored, the person's countries and work modes, a search term) and only a bounded pool is scored
 * (the same "top N per source, then merge" rule as Tech & Startups). Further pages come with a cursor (`moreWorldRows`).
 * Remote roles are not read here: in the world database they are only mirrors of Tech & Startups roles (techSlug set).
 */
const WORLD_PREFIX = "world:";

export const worldRowSlug = (slug: string) => WORLD_PREFIX + slug;
export function parseWorldRowSlug(rowSlug: string): string | null {
  const ref = parseJobRef(rowSlug);
  return ref?.source === "world" ? ref.slug : null;
}

/** How many Worldwide roles the App list carries: the newest for the free plan, the best fits (+ newest) for paid plans. */
export const WORLD_FREE_ROWS = 40;
export const WORLD_PAID_ROWS = 80;
/** Candidates scored per request for paid plans (bounded, whatever the size of the world database). */
export const WORLD_POOL = 1500;
/** One "Ver mais pelo mundo" page. */
export const WORLD_PAGE = 30;

export type WorldMode = "hybrid" | "onsite";
export type WorldQuery = {
  /** ISO countries of the role's first office; null = any country. */
  countries: string[] | null;
  /** Work modes; null = hybrid and on-site. */
  modes: WorldMode[] | null;
  /** Title or company (case-insensitive by the column collation), at most 80 characters. */
  q?: string;
  /** Posted (or first seen) on or after this date: "Novas esta semana". */
  since?: Date | null;
  take: number;
  /** Keyset cursor: the id of the last row of the previous page (order: postedAt desc, firstSeenAt desc, id desc). */
  after?: string | null;
  /** APP-553 · the App's filters (kinds, areas, sectors, level, city, salary, visa), read in the database. */
  app?: WorldAppFilter | null;
};

/**
 * APP-553 · The App filters that Worldwide rows are filtered by in the database. `rights`: the countries the person may
 * work in without a visa (visa-status.ts `workRights`), needed only when `visa` is set (no rights → the visa filter is off).
 */
export type WorldAppFilter = Pick<JobFilters, "city" | "kinds" | "areas" | "sectors" | "levels" | "pay" | "min" | "cur" | "per" | "visa"> & { rights: string[] | null };

/** Has any App filter that narrows Worldwide rows beyond country and mode. */
export const hasAppFilter = (f: WorldAppFilter | null | undefined) =>
  !!f && (!!f.city || f.kinds.length > 0 || f.areas.length > 0 || f.sectors.length > 0 || f.levels.length > 0 || f.pay || f.min != null || f.visa.includes("support") || (f.visa.length > 0 && !!f.rights));

const packedIn = (col: "appKinds" | "appAreas" | "appSectors", vals: readonly string[]): Prisma.WorldJobWhereInput => ({ OR: vals.map((v) => ({ [col]: { contains: `,${v},` } })) });

/**
 * The where clause of the App filters on Worldwide rows (pure, tested). Mirrors job-filters.ts `matchesGroup`: lists are OR
 * within a group; salary minimum in the posting's own currency (no conversion) on the top of the range; visa relative to
 * the person's rights (free = a country they may work in; otherwise the ad's signal: yes / no / not said).
 */
export function worldAppWhere(f: WorldAppFilter): Prisma.WorldJobWhereInput[] {
  const and: Prisma.WorldJobWhereInput[] = [];
  if (f.city) and.push({ appCity: f.city.slice(0, 80) });
  if (f.kinds.length) and.push(packedIn("appKinds", f.kinds));
  if (f.areas.length) and.push(packedIn("appAreas", f.areas));
  if (f.sectors.length) and.push(packedIn("appSectors", f.sectors));
  if (f.levels.length) and.push({ appLevel: { in: f.levels.map((l) => (l === "none" ? "" : l)) } });
  if (f.min != null) {
    const per = f.per === "hour" ? [{ period: "hour", k: 1 }] : [{ period: "year", k: 1 }, { period: "month", k: 12 }, { period: "week", k: 52 }, { period: "day", k: 260 }];
    and.push({
      salaryCurrency: f.cur,
      // Same sanity range as payOf in the browser (QA M12): per year 1 000–5 000 000, per hour 1–1 000.
      OR: per.map(({ period, k }) => {
        const lo = f.min! / k;
        const hi = (f.per === "hour" ? 1000 : 5_000_000) / k;
        return { salaryPeriod: period, OR: [{ salaryMax: { gte: lo, lte: hi } }, { salaryMax: null, salaryMin: { gte: lo, lte: hi } }, { salaryMax: { gt: hi }, salaryMin: { gte: lo, lte: hi } }] };
      }),
    });
  } else if (f.pay) and.push({ salaryMin: { not: null } });
  // B2: the same state as the tag (visa-status.ts, single-country Worldwide rows): the ad's "no" wins; the ad's "yes", or
  // nothing in the ad and a register of the role's own country (appReg), sponsors.
  const sponsor: Prisma.WorldJobWhereInput = { OR: [{ visa: "yes" }, { visa: null, appReg: 1 }] };
  const ors: Prisma.WorldJobWhereInput[] = [];
  if (f.visa.includes("support")) ors.push(sponsor);
  if (f.rights) {
    const rights = f.rights.slice(0, 300);
    const out: Prisma.WorldJobWhereInput = { country: { notIn: [...rights, ""] } };
    if (f.visa.includes("free")) ors.push({ country: { in: rights.length ? rights : ["--"] } });
    if (f.visa.includes("sponsors")) ors.push({ AND: [out, sponsor] });
    if (f.visa.includes("no")) ors.push({ AND: [out, { visa: "no" }] });
    if (f.visa.includes("unknown")) ors.push({ AND: [out, { visa: null }, { OR: [{ appReg: null }, { appReg: 0 }] }] });
  }
  if (f.visa.length && ors.length) and.push({ OR: ors });
  return and;
}

const EN = new Intl.DisplayNames(["en"], { type: "region" });

/** The where clause of a world query (pure, tested). Never returns mirrored remote roles. */
export type WorldFilter = Pick<WorldQuery, "countries" | "modes" | "q" | "since">;

export function worldQueryWhere(q: WorldFilter): Prisma.WorldJobWhereInput {
  const term = worldTerm(q.q);
  const modes = q.modes?.length ? q.modes : (["hybrid", "onsite"] as WorldMode[]);
  return {
    closedAt: null,
    techSlug: null,
    workMode: { in: modes },
    ...(q.countries ? { country: { in: q.countries.slice(0, 60) } } : {}),
    ...(term ? { OR: termWhere(term) } : {}),
    // Same date as the row shows (postedAt, or firstSeenAt when the board gives none).
    ...(q.since ? { AND: [{ OR: [{ postedAt: { gte: q.since } }, { postedAt: null, firstSeenAt: { gte: q.since } }] }] } : {}),
  };
}

/** VPS: word search through the FULLTEXT index (a LIKE over millions of rows scans them all), like /jobs/worldwide. */
function termWhere(term: string): Prisma.WorldJobWhereInput[] {
  const words = worldOnVps() ? ftWords(term) : null;
  return words ? [{ title: { search: words } }, { company: { search: words } }] : [{ title: { contains: term } }, { company: { contains: term } }];
}

const worldTerm = (q: string | undefined) => (q ?? "").replace(/\s+/g, " ").trim().slice(0, 80);

/** At most this many already-shown roles are skipped by one "Ver mais" request (the initial list holds ≤ WORLD_PAID_ROWS). */
export const WORLD_EXCLUDE_MAX = 120;

/**
 * One "Ver mais vagas pelo mundo" page (QA I1): the next roles in the database order after `after`, without the roles the
 * list already shows (`exclude`, the initial list's best fits and newest). Because at most `exclude.size` rows can be
 * dropped, one read of `page + 1 + exclude.size` rows is enough. `next` is the last kept row: the following page starts
 * there, and an excluded row after it is dropped again (never shown twice, never skipped).
 */
export async function nextWorldPage<R extends { id: string }>(
  load: (take: number, after: string | null) => Promise<R[]>,
  opts: { after: string | null; exclude: ReadonlySet<string>; page: number },
): Promise<{ rows: R[]; next: string | null }> {
  const raw = await load(opts.page + 1 + opts.exclude.size, opts.after);
  const kept = raw.filter((r) => !opts.exclude.has(r.id));
  const rows = kept.slice(0, opts.page);
  return { rows, next: kept.length > opts.page && rows.length ? rows[rows.length - 1].id : null };
}

/**
 * Rows after `last` in the order postedAt desc, firstSeenAt desc, id desc (the VPS date indexes end in postedAt,
 * firstSeenAt, so the walk needs no sort; MySQL sorts NULL dates last in a descending order).
 */
export function worldKeyset(last: { id: string; postedAt: Date | null; firstSeenAt: Date }): Prisma.WorldJobWhereInput {
  const tail: Prisma.WorldJobWhereInput[] = [{ firstSeenAt: { lt: last.firstSeenAt } }, { firstSeenAt: last.firstSeenAt, id: { lt: last.id } }];
  if (!last.postedAt) return { postedAt: null, OR: tail };
  return { OR: [{ postedAt: { lt: last.postedAt } }, { postedAt: last.postedAt, OR: tail }, { postedAt: null }] };
}

const select = {
  id: true, slug: true, company: true, title: true, location: true, country: true, workMode: true, salary: true, summary: true, postedAt: true, firstSeenAt: true, facts: true, countries: true,
  // APP-553 · signals (visa, pay) and the App facets.
  visa: true, salaryMin: true, salaryMax: true, salaryCurrency: true, salaryPeriod: true, appKinds: true, appAreas: true, appSectors: true, appLevel: true, appCity: true, appV: true, appReg: true, dedupKey: true,
} as const;
type SelectedRow = { id: string; slug: string; company: string; title: string; location: string; country: string; workMode: string; salary: string | null; summary: string; postedAt: Date | null; firstSeenAt: Date; facts: unknown; countries: unknown; visa: string | null; salaryMin: number | null; salaryMax: number | null; salaryCurrency: string | null; salaryPeriod: string | null; appKinds: string | null; appAreas: string | null; appSectors: string | null; appLevel: string | null; appCity: string | null; appV: number | null; appReg: number | null; dedupKey: string };

const pickList = <T extends string>(v: string | null, allowed: readonly T[]) => unpack(v).filter((x): x is T => (allowed as readonly string[]).includes(x));
/** APP-553 · the filter facets of a Worldwide row from its columns (the same rules as `jobFacets`, filled at store time). */
export function worldRowFacets(r: Pick<SelectedRow, "country" | "workMode" | "visa" | "salaryMin" | "salaryMax" | "salaryCurrency" | "salaryPeriod" | "appKinds" | "appAreas" | "appSectors" | "appLevel" | "appCity"> & { appReg?: number | null }): JobFacets {
  return {
    countries: r.country ? [r.country] : [],
    worldwide: false,
    city: r.appCity || null,
    modes: [r.workMode === "hybrid" ? "hybrid" : "onsite"],
    kinds: pickList(r.appKinds, WORK_TYPES),
    areas: pickList(r.appAreas, FILTER_AREAS),
    sectors: pickList(r.appSectors, SECTORS),
    level: (JOB_LEVELS as readonly string[]).includes(r.appLevel ?? "") && r.appLevel !== "none" ? (r.appLevel as JobLevel) : null,
    pay: r.salaryMin != null || r.salaryMax != null ? payOf({ min: r.salaryMin, max: r.salaryMax, period: r.salaryPeriod, currency: r.salaryCurrency }) : null,
    ad: r.visa === "yes" ? "yes" : r.visa === "no" ? "no" : null,
    reg: r.appReg === 1,
    support: r.visa === "yes" || (r.visa == null && r.appReg === 1),
  };
}

/** The place line: the board's location, or the country's name when the board only gave a work mode ("Hybrid") or nothing. */
export function worldPlace(location: string, country: string): string {
  const loc = location.trim();
  if (loc && !/^(hybrid|on-?site|in[- ]office|remote|office)$/i.test(loc)) return loc;
  return country ? EN.of(country) ?? country : "";
}

/** One world role shaped like a SOJI job for the shared match engine (title, categories, location) and the list. */
function toRow(r: SelectedRow) {
  return {
    id: r.id,
    slug: r.slug,
    rowSlug: worldRowSlug(r.slug),
    company: r.company,
    title: r.title,
    salaryText: r.salary,
    createdAt: (r.postedAt ?? r.firstSeenAt).toISOString(),
    location: worldPlace(r.location, r.country),
    remote: false,
    workMode: r.workMode as WorldMode,
    country: r.country,
    contractType: "full_time",
    salaryMin: null,
    salaryMax: null,
    categories: classifyTitle(r.title).map((c) => c.slug),
    languages: [] as string[],
    // The summary only (220 chars): the full description stays compressed in the database (scoring reads titles mostly).
    translation: { title: r.title, description: r.summary },
    enTitle: r.title,
    meta: null,
    facts: r.facts as unknown,
    // A row the App facets backfill has not reached yet: the title's facets (kinds as the row shows them).
    facets: withAllCountries(r, r.appV == null ? { ...worldRowFacets(r), kinds: jobWorkTypes({ source: "world", title: r.title }) ?? [], areas: jobAreas(r.title), sectors: jobSectors(r.title, r.company), level: jobLevel(r.title) } : worldRowFacets(r)),
  };
}
/** R6: all office countries of the role (its facts' offices + the stored first country), for the visa tag and panel. */
function withAllCountries(r: { country: string; facts: unknown; countries?: unknown }, f: JobFacets): JobFacets {
  const offices = (readFacts(r.facts).locations ?? []).map((l) => l.country).filter((c): c is string => !!c && /^[A-Z]{2}$/.test(c));
  // The board's own country list ("London, New York, NY, Toronto" → GB, US, CA); facts keep one office when it lists one.
  const board = Array.isArray(r.countries) ? r.countries.filter((c): c is string => typeof c === "string" && /^[A-Z]{2}$/.test(c)) : [];
  const all = [...new Set([r.country, ...offices, ...board].filter(Boolean))];
  return all.length > 1 ? { ...f, allCountries: all } : f;
}
export type WorldRow = ReturnType<typeof toRow>;

/** Open Worldwide roles matching `q`, newest first, bounded by `take`. [] when the section is off or the database fails. */
export async function loadWorldRows(q: WorldQuery): Promise<WorldRow[]> {
  return (await loadWorldRowsState(q)).rows;
}
/** Round 3 N3-5: the rows and whether the read was cut or queued out (`slow`), so the list can say so and offer a retry. */
export async function loadWorldRowsState(q: WorldQuery): Promise<{ rows: WorldRow[]; slow: boolean }> {
  const page = await readWorldPage(q, { take: q.take, after: q.after ?? null, exclude: new Set() });
  return { rows: page.rows, slow: page.slow };
}

/** One page of Worldwide rows: `next` = where the following page starts (null at the true end); `slow` = the read was cut
 *  short by the time limit (a rare mix on millions of rows), so the list says so and offers to continue, never "the end". */
export type WorldPage = { rows: WorldRow[]; next: string | null; slow: boolean };

/** Candidates read per step, the time a page may take, and the hard limit of each statement (the database cuts it). */
const POSTING_STEP = 400;
const SCAN_STEP = 2000;
export const PAGE_BUDGET_MS = 4000;
export const STATEMENT_LIMIT_S = 4;
/** A filter group whose roles in the scope are at most this many is read through its posting list (B1, measured). */
export const POSTING_MAX = 60_000;

/**
 * Round 2 (Lead): an App world read holds at most ONE of the pool's 4 connections, so App reads queue here (one at a time
 * per process) and never starve /jobs/worldwide. A read that waits longer than its budget returns `slow`.
 */
let appReadBusy: Promise<void> = Promise.resolve();
async function oneConnection<T>(fn: () => Promise<T>, waitMs: number): Promise<T | "busy"> {
  let release!: () => void;
  const mine = new Promise<void>((r) => (release = r));
  const prev = appReadBusy;
  appReadBusy = prev.then(() => mine);
  const waited = await Promise.race([prev.then(() => true), new Promise<false>((r) => setTimeout(() => r(false), waitMs))]);
  if (!waited) {
    void prev.then(release);
    return "busy";
  }
  try {
    return await fn();
  } finally {
    release();
  }
}

/** A statement the database stops itself after STATEMENT_LIMIT_S (MariaDB on the VPS, the 12-01 pattern; MySQL hint locally). */
export function limited(sql: string): string {
  return worldOnVps() ? `SET STATEMENT max_statement_time=${STATEMENT_LIMIT_S} FOR ${sql}` : sql.replace(/^SELECT /, `SELECT /*+ MAX_EXECUTION_TIME(${STATEMENT_LIMIT_S * 1000}) */ `);
}

type Pos = { id: string; postedAt: Date | null; firstSeenAt: Date };
type Cand = { jobId: string; postedAt: Date | null; firstSeenAt: Date };

/**
 * APP-553 B1 + round 2 · No window: every role a filter matches is reachable, so the counts (snapshot cube) equal the results.
 * One loop for every read: candidates come in date order in steps, from
 * - the driver's posting list (WorldAppFacet; one row per job, `DISTINCT`, so two values of one group never repeat a role,
 *   R1) when a filter group has a known estimate ≤ POSTING_MAX in the scope (a missing estimate = large, R3), or
 * - the scope's own date order (closedAt, techSlug, country, workMode, postedAt…) otherwise;
 * then the other filters are checked on those ids only. Each statement is cut by the database at STATEMENT_LIMIT_S (frees its
 * connection) and the page by PAGE_BUDGET_MS; a cut page returns what it found and `next` = the last position SCANNED, so
 * "Continuar a procurar" always moves forward (R2). Search on the VPS: the FULLTEXT id read shared with /jobs/worldwide.
 * Errors: only an unreachable database marks the section down (12-01 rule); a slow statement returns `slow`.
 */
export async function readWorldPage(q: WorldQuery, opts: { take: number; after: string | null; exclude: ReadonlySet<string>; estimates?: Record<string, number> }): Promise<WorldPage> {
  if (!worldEnabled()) return { rows: [], next: null, slow: false };
  const r = await oneConnection(() => readWorldPageNow(q, opts), PAGE_BUDGET_MS);
  return r === "busy" ? { rows: [], next: opts.after, slow: true } : r;
}

async function readWorldPageNow(q: WorldQuery, opts: { take: number; after: string | null; exclude: ReadonlySet<string>; estimates?: Record<string, number> }): Promise<WorldPage> {
  const t0 = Date.now();
  // Round 3: the last position read, so a statement the database cuts also resumes from there (not from `after`).
  let lastRead: string | null = null;
  const out: SelectedRow[] = [];
  try {
    let pos: Pos | null = null;
    if (opts.after) {
      pos = await wdb().worldJob.findUnique({ where: { id: opts.after }, select: { id: true, postedAt: true, firstSeenAt: true } });
      if (!pos) return { rows: [], next: null, slow: false };
    }
    const term = worldTerm(q.q);
    const ids = term && worldOnVps() ? await searchIdsFor(term) : null;
    const base = worldQueryWhere(ids ? { ...q, q: "" } : q);
    const app = hasAppFilter(q.app) ? worldAppWhere(q.app!) : [];
    const filters: Prisma.WorldJobWhereInput[] = [base, ...app, ...(ids ? [{ id: { in: ids.length ? ids : ["-"] } }] : [])];
    const cutoff = term && !ids ? await searchCutoff(q) : null;
    if (cutoff) filters.push({ postedAt: { gte: cutoff } });
    // Search on the VPS: at most SEARCH_CAP ids, read and sorted in one go (as /jobs/worldwide).
    if (ids) {
      const raw = await wdb().worldJob.findMany({ where: { AND: [...filters, ...(pos ? [worldKeyset(pos)] : [])] }, orderBy: [{ postedAt: "desc" }, { firstSeenAt: "desc" }, { id: "desc" }], take: opts.take + 1 + opts.exclude.size, select });
      return finish(raw, opts, null);
    }
    const driver = q.app ? pickDriver(q, opts.estimates ?? {}) : null;
    const seen = new Set<string>();
    for (;;) {
      const step = driver ? await postingStep(driver, q, pos, POSTING_STEP) : await scanStep(q, pos, SCAN_STEP);
      if (!step.length) return finish(out, opts, null);
      const found = await wdb().worldJob.findMany({ where: { AND: [...filters, { id: { in: step.map((x) => x.jobId) } }] }, select });
      const byId = new Map(found.map((r) => [r.id, r]));
      for (const x of step) {
        const r = byId.get(x.jobId);
        // R1: one row per job id. (Not per dedupKey: the counts count ids, and the store already keeps one open row per
        // dedupKey — 0 repeats among real roles; the local repeats are the synthetic copies, round 2 N9.)
        if (!r || seen.has(r.id) || opts.exclude.has(r.id)) continue;
        seen.add(r.id);
        out.push(r);
        if (out.length > opts.take) return finish(out, opts, null);
      }
      const last = step[step.length - 1];
      pos = { id: last.jobId, postedAt: last.postedAt, firstSeenAt: last.firstSeenAt };
      lastRead = last.jobId;
      if (Date.now() - t0 > PAGE_BUDGET_MS) return finish(out, opts, pos.id, true);
    }
  } catch (e) {
    if (markWorldDown(e)) console.error("[world-feed] unreachable", e instanceof Error ? e.message.slice(0, 160) : e);
    else console.error("[world-feed] slow or failed read", e instanceof Error ? e.message.slice(0, 160) : e);
    // Keep what was found before the cut.
    const rows = out.filter((r) => !opts.exclude.has(r.id)).slice(0, opts.take);
    return { rows: rows.map(toRow), next: lastRead ?? opts.after, slow: true };
  }
}

/** A full page (take + 1 found) → next = its last row; fewer → the true end, unless the budget ran out (`scanned`). */
function finish(found: SelectedRow[], opts: { take: number; exclude: ReadonlySet<string> }, scanned: string | null, cut = false): WorldPage {
  const kept = found.filter((r) => !opts.exclude.has(r.id));
  const rows = kept.slice(0, opts.take);
  if (kept.length > opts.take) return { rows: rows.map(toRow), next: rows[rows.length - 1].id, slow: false };
  return { rows: rows.map(toRow), next: cut ? (rows.length ? rows[rows.length - 1].id : scanned) : null, slow: cut && rows.length < opts.take };
}

/** Keyset condition (postedAt, firstSeenAt, id desc) in SQL for the candidate steps. */
function keysetSql(pos: Pos | null, idCol: string): { sql: string; params: (string | Date)[] } {
  if (!pos) return { sql: "", params: [] };
  if (pos.postedAt)
    return { sql: ` AND (\`postedAt\` < ? OR (\`postedAt\` = ? AND (\`firstSeenAt\` < ? OR (\`firstSeenAt\` = ? AND \`${idCol}\` < ?))) OR \`postedAt\` IS NULL)`, params: [pos.postedAt, pos.postedAt, pos.firstSeenAt, pos.firstSeenAt, pos.id] };
  return { sql: ` AND \`postedAt\` IS NULL AND (\`firstSeenAt\` < ? OR (\`firstSeenAt\` = ? AND \`${idCol}\` < ?))`, params: [pos.firstSeenAt, pos.firstSeenAt, pos.id] };
}

/** The scope's roles in date order (scope columns only: open, not mirrored, modes, countries, "Novas"). */
export function scanStepSql(q: WorldQuery, pos: Pos | null, n: number): { sql: string; params: (string | Date)[] } {
  const scope = scopeSql(q);
  const ks = keysetSql(pos, "id");
  return {
    sql: limited("SELECT `id` AS `jobId`, `postedAt`, `firstSeenAt` FROM `WorldJob` WHERE " + scope.sql + ks.sql + " ORDER BY `postedAt` DESC, `firstSeenAt` DESC, `id` DESC LIMIT " + n),
    params: [...scope.params, ...ks.params],
  };
}
async function scanStep(q: WorldQuery, pos: Pos | null, n: number): Promise<Cand[]> {
  const { sql, params } = scanStepSql(q, pos, n);
  return wdb().$queryRawUnsafe<Cand[]>(sql, ...params);
}

// ── 04/12 · Vagas › Remotas: remote roles of the world database ─────────────────────────────────────────────────────
//
// The App's Worldwide rows above are hybrid / on-site only. Remotas pages the world store's remote roles (303k on the VPS,
// 04/12): the Tech & Startups mirrors (techSlug set; listed and opened as Tech rows, "tech:<slug>") and the remote roles
// read from the career sites (techSlug null; "world:<slug>"). One read walks the index (closedAt, workMode, postedAt,
// firstSeenAt) — InnoDB appends the primary key, so (postedAt, firstSeenAt, id) desc is the index order and no sort runs —
// with a keyset cursor (never OFFSET). Same guards as the other App world reads: one connection per process
// (`oneConnection`), each statement cut by the database at STATEMENT_LIMIT_S, a page budget of PAGE_BUDGET_MS, and a busy
// or slow read returns `slow` (the list says so and offers to keep going), never an error.

/** The index the Remotas walk reads (created on the VPS by migrate.ts; the Prisma schema has it for local databases). */
export const REMOTE_INDEX = "WorldJob_closedAt_workMode_postedAt_firstSeenAt_idx";
/** Candidates read per step when filters or a search check the rows (no filter: one read of a page + 1). */
export const REMOTE_STEP = 300;

export type RemotePos = Pos;
const REMOTE_CURSOR = /^r1\.(n|\d{1,15})\.(\d{1,15})\.([a-z0-9]{10,40})$/i;

/** The position of the last row a Remotas page read, as an opaque string for the browser: `r1.<postedAt ms|n>.<firstSeenAt ms>.<id>`. */
export function encodeRemoteCursor(p: RemotePos): string {
  return `r1.${p.postedAt ? p.postedAt.getTime() : "n"}.${p.firstSeenAt.getTime()}.${p.id}`;
}

/** The cursor back into a position; anything malformed (or not a string) is null, never thrown. */
export function decodeRemoteCursor(s: unknown): RemotePos | null {
  if (typeof s !== "string" || s.length > 80) return null;
  const m = REMOTE_CURSOR.exec(s);
  if (!m) return null;
  const firstSeenAt = new Date(Number(m[2]));
  const postedAt = m[1] === "n" ? null : new Date(Number(m[1]));
  if (Number.isNaN(firstSeenAt.getTime()) || (postedAt && Number.isNaN(postedAt.getTime()))) return null;
  return { id: m[3], postedAt, firstSeenAt };
}

/**
 * One step of the Remotas walk (pure, tested): open remote roles in date order after `pos`, optionally posted since a date
 * ("Novas esta semana", the row's date: postedAt, or firstSeenAt when the board gives none). `vps`: name the index (it exists
 * only there by migrate.ts) and use MariaDB's statement limit; elsewhere the MySQL hint.
 */
export function remoteStepSql(pos: RemotePos | null, n: number, opts: { since?: Date | null; vps?: boolean } = {}): { sql: string; params: (string | Date)[] } {
  const vps = opts.vps ?? worldOnVps();
  const ks = keysetSql(pos, "id");
  const since = opts.since ? " AND (`postedAt` >= ? OR (`postedAt` IS NULL AND `firstSeenAt` >= ?))" : "";
  const select =
    "SELECT `id` AS `jobId`, `postedAt`, `firstSeenAt` FROM `WorldJob`" + (vps ? " FORCE INDEX (`" + REMOTE_INDEX + "`)" : "") +
    " WHERE `closedAt` IS NULL AND `workMode` = ?" + since + ks.sql + " ORDER BY `postedAt` DESC, `firstSeenAt` DESC, `id` DESC LIMIT " + Math.max(1, Math.min(Math.floor(n), 2000));
  const limit = vps ? `SET STATEMENT max_statement_time=${STATEMENT_LIMIT_S} FOR ${select}` : select.replace(/^SELECT /, `SELECT /*+ MAX_EXECUTION_TIME(${STATEMENT_LIMIT_S * 1000}) */ `);
  return { sql: limit, params: ["remote", ...(opts.since ? [opts.since, opts.since] : []), ...ks.params] };
}

const remoteSelect = { ...select, techSlug: true } as const;
export type RemoteRaw = SelectedRow & { techSlug: string | null };
export type RemotePage = { rows: RemoteRaw[]; next: string | null; slow: boolean };

/**
 * The filter facets of a remote row (pure, tested): the stored countries (ISO codes or "worldwide", like Tech & Startups),
 * no city, mode remote, and the signals from the columns (the App facets backfill skips remote roles, so kinds, areas,
 * sectors and level come from the title, as for a row the backfill has not reached).
 */
export function remoteFacets(r: Pick<RemoteRaw, "title" | "company" | "countries" | "country" | "techSlug" | "visa" | "salaryMin" | "salaryMax" | "salaryCurrency" | "salaryPeriod" | "appReg">): JobFacets {
  const list = Array.isArray(r.countries) ? r.countries.filter((c): c is string => typeof c === "string") : [];
  const countries = list.length ? list : r.country ? [r.country] : [];
  const f = jobFacets({
    title: r.title,
    company: r.company,
    countries,
    city: null,
    modes: ["remote"],
    kinds: jobWorkTypes({ source: r.techSlug ? "tech" : "world", title: r.title }),
    salary: r.salaryMin != null || r.salaryMax != null ? { min: r.salaryMin, max: r.salaryMax, period: r.salaryPeriod, currency: r.salaryCurrency } : null,
    ad: r.visa === "yes" ? "yes" : r.visa === "no" ? "no" : null,
  });
  return { ...f, reg: r.appReg === 1, support: r.visa === "yes" || (r.visa == null && r.appReg === 1) };
}

/**
 * One Remotas page: up to `take` rows after `after`, newest first. `keep` (filters, search) picks the rows of each step it
 * accepts (by world id); without it one read of `take + 1` rows decides the page. `next`: the cursor of the last row shown
 * (a full page) or of the last row READ (a page the budget cut, so "Continuar a procurar" always moves forward); null at the
 * true end.
 */
export async function readRemotePage(opts: { after: RemotePos | null; take: number; since?: Date | null; keep?: (rows: RemoteRaw[]) => Promise<ReadonlySet<string>> }): Promise<RemotePage> {
  if (!worldEnabled()) return { rows: [], next: null, slow: false };
  const r = await oneConnection(() => readRemotePageNow(opts), PAGE_BUDGET_MS);
  return r === "busy" ? { rows: [], next: opts.after ? encodeRemoteCursor(opts.after) : null, slow: true } : r;
}

async function readRemotePageNow(opts: { after: RemotePos | null; take: number; since?: Date | null; keep?: (rows: RemoteRaw[]) => Promise<ReadonlySet<string>> }): Promise<RemotePage> {
  const t0 = Date.now();
  const out: RemoteRaw[] = [];
  let pos: RemotePos | null = opts.after;
  const n = opts.keep ? REMOTE_STEP : opts.take + 1;
  try {
    for (;;) {
      const { sql, params } = remoteStepSql(pos, n, { since: opts.since });
      const step = await wdb().$queryRawUnsafe<Cand[]>(sql, ...params);
      if (!step.length) return remoteFinish(out, opts.take, null);
      const found = (await wdb().worldJob.findMany({ where: { id: { in: step.map((x) => x.jobId) }, closedAt: null, workMode: "remote" }, select: remoteSelect })) as RemoteRaw[];
      const byId = new Map(found.map((x) => [x.id, x]));
      const ordered = step.map((x) => byId.get(x.jobId)).filter((x): x is RemoteRaw => !!x);
      const kept = opts.keep ? await opts.keep(ordered) : null;
      for (const x of ordered) {
        if (kept && !kept.has(x.id)) continue;
        out.push(x);
        if (out.length > opts.take) return remoteFinish(out, opts.take, null);
      }
      const last = step[step.length - 1];
      pos = { id: last.jobId, postedAt: last.postedAt, firstSeenAt: last.firstSeenAt };
      if (step.length < n) return remoteFinish(out, opts.take, null);
      if (Date.now() - t0 > PAGE_BUDGET_MS) return remoteFinish(out, opts.take, pos);
    }
  } catch (e) {
    if (markWorldDown(e)) console.error("[world-feed] unreachable", e instanceof Error ? e.message.slice(0, 160) : e);
    else console.error("[world-feed] slow or failed remote read", e instanceof Error ? e.message.slice(0, 160) : e);
    const at = pos ?? opts.after;
    return { rows: out.slice(0, opts.take), next: at ? encodeRemoteCursor(at) : null, slow: true };
  }
}

/** A full page → the cursor of its last row; fewer rows → the end, unless the budget cut the walk at `scanned`. */
export function remoteFinish<R extends { id: string; postedAt: Date | null; firstSeenAt: Date }>(found: R[], take: number, scanned: RemotePos | null): { rows: R[]; next: string | null; slow: boolean } {
  const rows = found.slice(0, take);
  if (found.length > take) {
    const l = rows[rows.length - 1];
    return { rows, next: encodeRemoteCursor({ id: l.id, postedAt: l.postedAt, firstSeenAt: l.firstSeenAt }), slow: false };
  }
  return { rows, next: scanned ? encodeRemoteCursor(scanned) : null, slow: !!scanned };
}

async function searchIdsFor(term: string): Promise<string[]> {
  const words = ftWords(term);
  if (!words) return [];
  const { searchIds } = await import("@/lib/world/queries");
  return searchIds(words);
}

/** The filter group that drives a posting read: the one with the fewest roles in the scope (≤ POSTING_MAX), or null. */
export type PostingDriver = { keys: string[]; countries: string[] | null };
export function pickDriver(q: Pick<WorldQuery, "app" | "countries">, est: Record<string, number>): PostingDriver | null {
  const f = q.app;
  if (!f) return null;
  const groups: { keys: string[]; countries?: string[] | null }[] = [];
  if (f.levels.length && !f.levels.includes("none")) groups.push({ keys: f.levels.map((l) => `lv:${l}`) });
  if (f.kinds.length && !f.kinds.includes("fulltime")) groups.push({ keys: f.kinds.map((k) => `kd:${k}`) });
  if (f.areas.length) groups.push({ keys: f.areas.map((a) => `ar:${a}`) });
  if (f.sectors.length) groups.push({ keys: f.sectors.map((x) => `sc:${x}`) });
  if (f.city) groups.push({ keys: [cityKey(f.city)] });
  if (f.min != null) groups.push({ keys: [`py:${f.cur}`] });
  // "Apoio de visto" / "patrocina" read the sponsor postings; "patrocina" only outside the person's own countries.
  const visa = f.visa;
  if (visa.length && visa.every((v) => v === "support" || v === "sponsors")) groups.push({ keys: ["sp:1"], countries: visa.includes("support") || !f.rights ? null : q.countries?.filter((c) => !f.rights!.includes(c)) ?? null });
  if (visa.length && visa.every((v) => v === "no")) groups.push({ keys: ["vs:no"] });
  let best: { keys: string[]; countries?: string[] | null; n: number } | null = null;
  for (const g of groups) {
    // R3: a key without an estimate (no snapshot, a salary currency, a city outside the top 40) is "large": date path.
    const n = g.keys.reduce((sum, k) => sum + (est[k] ?? Infinity), 0);
    if (n <= POSTING_MAX && (!best || n < best.n)) best = { ...g, n };
  }
  return best ? { keys: best.keys, countries: best.countries ?? q.countries ?? null } : null;
}

export function postingStepSql(d: PostingDriver, q: WorldQuery, pos: Pos | null, n: number): { sql: string; params: (string | Date)[] } {
  const modes = q.modes?.length ? q.modes : ["hybrid", "onsite"];
  const params: (string | Date)[] = [...d.keys, ...modes];
  // R1: DISTINCT — a role with two values of the driving group (two areas) is one candidate. All its postings share the
  // role's dates, so the order (postedAt, firstSeenAt, jobId) stays a total order.
  let sql = "SELECT DISTINCT `jobId`, `postedAt`, `firstSeenAt` FROM `WorldAppFacet` WHERE `k` IN (" + d.keys.map(() => "?").join(",") + ") AND `workMode` IN (" + modes.map(() => "?").join(",") + ")";
  if (d.countries) {
    sql += " AND `country` IN (" + d.countries.slice(0, 300).map(() => "?").join(",") + ")";
    params.push(...d.countries.slice(0, 300));
  }
  const ks = keysetSql(pos, "jobId");
  return { sql: limited(sql + ks.sql + " ORDER BY `postedAt` DESC, `firstSeenAt` DESC, `jobId` DESC LIMIT " + n), params: [...params, ...ks.params] };
}
async function postingStep(d: PostingDriver, q: WorldQuery, pos: Pos | null, n: number): Promise<Cand[]> {
  if (d.countries && !d.countries.length) return [];
  const { sql, params } = postingStepSql(d, q, pos, n);
  return wdb().$queryRawUnsafe<Cand[]>(sql, ...params);
}

/**
 * V9 QA I1 · The Worldwide candidates for a person: the newest roles of their scope whose title contains one of the
 * person's words (profession, titles and areas → `WorldTerms.keywords`), or whose title or summary contains one of their
 * skills. Read in the database (the same candidate index and WORLD_SEARCH_WINDOW as a search), so a Product Designer in
 * Portugal gets design / product / front-end roles, not the 1 500 newest roles of any kind. No new column or index is
 * needed: measured 30/11 on ~195k local rows, 0.1–0.2 s for the query (0.5 s with the row read; ids kept 5 minutes).
 */
const candidateIds = new Map<string, { at: number; ids: { id: string }[] }>();
export async function loadWorldCandidates(q: WorldFilter, titleWords: string[], skillWords: string[], take: number): Promise<WorldRow[]> {
  const tw = [...new Set(titleWords.map((w) => w.slice(0, 40)).filter((w) => w.trim().length >= 2))].slice(0, 24);
  const sw = [...new Set(skillWords.map((w) => w.slice(0, 40)).filter((w) => w.trim().length >= 3))].slice(0, 8);
  if ((!tw.length && !sw.length) || !worldEnabled()) return [];
  try {
    const scope = scopeSql(q);
    const lim = Math.max(1, Math.min(take, 3000));
    const key = JSON.stringify([scope.params, tw, sw, lim]);
    const hit = candidateIds.get(key);
    let ids: { id: string }[];
    if (hit && Date.now() - hit.at < 300_000) ids = hit.ids;
    else {
      const cutoff = await searchCutoff(q, WORLD_CANDIDATE_WINDOW);
      // QA I10: skills are read in the title only (a LIKE over the summary doubled the cold read).
      const conds = [...tw.map(() => "`title` LIKE ?"), ...sw.map(() => "`title` LIKE ?")];
      // APP-551: one row per company and title (the same role for several offices or boards would fill the pool).
      ids = await wdb().$queryRawUnsafe<{ id: string }[]>(
        "SELECT MAX(`id`) AS `id` FROM `WorldJob` FORCE INDEX (`WorldJob_closedAt_techSlug_country_workMode_postedAt_idx`) WHERE " + scope.sql +
          (cutoff ? " AND `postedAt` >= ?" : "") + " AND (" + conds.join(" OR ") + ") GROUP BY `company`, `title` ORDER BY MAX(`postedAt`) DESC LIMIT " + lim,
        ...scope.params,
        ...(cutoff ? [cutoff] : []),
        ...tw.map(likeTerm),
        ...sw.map(likeTerm),
      );
      if (candidateIds.size > 300) candidateIds.clear();
      candidateIds.set(key, { at: Date.now(), ids });
    }
    if (!ids.length) return [];
    const rows = await wdb().worldJob.findMany({ where: { id: { in: ids.map((r) => r.id) } }, select });
    const order = new Map(ids.map((r, i) => [r.id, i]));
    return rows.sort((a, b) => order.get(a.id)! - order.get(b.id)!).map(toRow);
  } catch (e) {
    markWorldDown(e);
    console.error("[world-feed]", e instanceof Error ? e.message : e);
    return [];
  }
}

/** Open Worldwide roles by slug (a compare link to roles loaded by "Ver mais", QA B1). Unknown or closed slugs are left out. */
export async function loadWorldRowsBySlugs(slugs: string[]): Promise<WorldRow[]> {
  const list = [...new Set(slugs)].slice(0, 10);
  if (!list.length || !worldEnabled()) return [];
  try {
    const rows = await wdb().worldJob.findMany({ where: { slug: { in: list }, closedAt: null, techSlug: null }, select });
    return rows.map(toRow);
  } catch (e) {
    markWorldDown(e);
    console.error("[world-feed]", e instanceof Error ? e.message : e);
    return [];
  }
}

/**
 * QA M5 · The free plan's country when the profile has none: from the account's time zone (IANA zone → country, the
 * zones people actually use). The stored default ("Europe/Lisbon") only counts for a Portuguese-speaking account, since
 * every account starts with it. null = unknown (the list then shows the newest roles of several countries, and says so).
 */
const TZ_COUNTRY: Record<string, string> = {
  "Europe/Lisbon": "PT", "Atlantic/Madeira": "PT", "Atlantic/Azores": "PT", "Europe/Madrid": "ES", "Atlantic/Canary": "ES",
  "Europe/London": "GB", "Europe/Dublin": "IE", "Europe/Paris": "FR", "Europe/Berlin": "DE", "Europe/Amsterdam": "NL",
  "Europe/Brussels": "BE", "Europe/Luxembourg": "LU", "Europe/Zurich": "CH", "Europe/Vienna": "AT", "Europe/Rome": "IT",
  "Europe/Stockholm": "SE", "Europe/Oslo": "NO", "Europe/Copenhagen": "DK", "Europe/Helsinki": "FI", "Europe/Warsaw": "PL",
  "Europe/Prague": "CZ", "Europe/Budapest": "HU", "Europe/Bucharest": "RO", "Europe/Sofia": "BG", "Europe/Athens": "GR",
  "Europe/Istanbul": "TR", "Europe/Kiev": "UA", "Europe/Kyiv": "UA", "Europe/Tallinn": "EE", "Europe/Riga": "LV", "Europe/Vilnius": "LT",
  "America/Sao_Paulo": "BR", "America/Fortaleza": "BR", "America/Recife": "BR", "America/Bahia": "BR", "America/Manaus": "BR",
  "America/Belem": "BR", "America/New_York": "US", "America/Chicago": "US", "America/Denver": "US", "America/Los_Angeles": "US",
  "America/Phoenix": "US", "America/Toronto": "CA", "America/Vancouver": "CA", "America/Mexico_City": "MX", "America/Bogota": "CO",
  "America/Lima": "PE", "America/Santiago": "CL", "America/Argentina/Buenos_Aires": "AR", "America/Buenos_Aires": "AR",
  "America/Montevideo": "UY", "America/Caracas": "VE", "Africa/Luanda": "AO", "Africa/Maputo": "MZ", "Africa/Lagos": "NG",
  "Africa/Johannesburg": "ZA", "Africa/Cairo": "EG", "Africa/Casablanca": "MA", "Africa/Nairobi": "KE", "Asia/Kolkata": "IN",
  "Asia/Calcutta": "IN", "Asia/Dubai": "AE", "Asia/Singapore": "SG", "Asia/Tokyo": "JP", "Asia/Shanghai": "CN", "Asia/Hong_Kong": "HK",
  "Asia/Manila": "PH", "Asia/Jakarta": "ID", "Asia/Karachi": "PK", "Asia/Seoul": "KR", "Australia/Sydney": "AU", "Australia/Melbourne": "AU",
  "Pacific/Auckland": "NZ",
};
export function countryFromAccount(timezone: string | null | undefined, locale: string | null | undefined): string | null {
  if (!timezone) return null;
  if (timezone === "Europe/Lisbon" && locale !== "pt") return null;
  return TZ_COUNTRY[timezone] ?? null;
}

/**
 * The date of the WORLD_SEARCH_WINDOW-th newest role of a scope (null when the scope is smaller): searches stop there.
 * One index read, kept 5 minutes per scope.
 */
const cutoffs = new Map<string, { at: number; v: Date | null }>();

/** Newest-first day counts → the first day (UTC midnight) that completes `window` roles; null when the scope is smaller. */
export function cutoffFromDays(days: { d: Date | string | null; n: bigint | number }[], window: number): Date | null {
  let sum = 0;
  for (const { d, n } of days) {
    if (d == null) continue;
    sum += Number(n);
    if (sum >= window) {
      const day = d instanceof Date ? d : new Date(`${String(d).slice(0, 10)}T00:00:00Z`);
      return new Date(Date.UTC(day.getUTCFullYear(), day.getUTCMonth(), day.getUTCDate()));
    }
  }
  return null;
}
const CUTOFF_TTL_MS = 30 * 60_000;
/** Cut-offs being read right now: two pools of one request share one read. */
const cutoffReads = new Map<string, Promise<Date | null>>();
function searchCutoff(q: WorldFilter, window = WORLD_SEARCH_WINDOW): Promise<Date | null> {
  // VPS rule (2026-11-30): no per-scope GROUP BY over millions of rows in a request; the window is the newest roles overall.
  if (worldOnVps()) return vpsWindowCutoff(window * VPS_WINDOW_FACTOR);
  const key = JSON.stringify([scopeSql({ countries: q.countries, modes: q.modes, since: q.since }).params, window]);
  const running = cutoffReads.get(key);
  if (running) return running;
  const p = readCutoff(q, window).finally(() => cutoffReads.delete(key));
  cutoffReads.set(key, p);
  return p;
}
async function readCutoff(q: WorldFilter, window: number): Promise<Date | null> {
  const scope = scopeSql({ countries: q.countries, modes: q.modes, since: q.since });
  const key = JSON.stringify([scope.params, window]);
  const hit = cutoffs.get(key);
  // QA I10: the cut-off moves slowly (new roles arrive every few minutes), so it is kept 30 minutes.
  if (hit && Date.now() - hit.at < CUTOFF_TTL_MS) return hit.v;
  // QA I10: roles per day in the scope, read from the scope index only (no row reads, no sort of the whole scope: ~50 ms
  // on 147k local rows, against 0.4–1.2 s for the OFFSET read), then the newest days that hold `window` roles. The
  // cut-off is a day boundary, so the window may hold up to one day more.
  const days = await wdb().$queryRawUnsafe<{ d: Date | string; n: bigint | number }[]>(
    "SELECT DATE(`postedAt`) AS `d`, COUNT(*) AS `n` FROM `WorldJob` FORCE INDEX (`WorldJob_closedAt_techSlug_country_workMode_postedAt_idx`) WHERE " + scope.sql + " GROUP BY `d` ORDER BY `d` DESC",
    ...scope.params,
  );
  const v = cutoffFromDays(days, window);
  if (cutoffs.size > 200) cutoffs.clear();
  cutoffs.set(key, { at: Date.now(), v });
  return v;
}

/**
 * APP-553 · On the VPS store a scope can hold millions of roles, so windows are counted over the whole open table instead
 * of the person's scope: the date of the n-th newest open role, read by walking the (closedAt, postedAt, firstSeenAt) index
 * (index-only, n entries; never a sort). Kept 30 minutes. Roles without a posting date fall outside a window.
 */
export const VPS_WINDOW_FACTOR = 10;
export const VPS_APP_WINDOW = 50_000;
const vpsCutoffs = new Map<number, { at: number; v: Date | null; p?: Promise<Date | null> }>();
export function vpsWindowCutoff(n = VPS_APP_WINDOW): Promise<Date | null> {
  const hit = vpsCutoffs.get(n);
  if (hit?.p) return hit.p;
  if (hit && Date.now() - hit.at < CUTOFF_TTL_MS) return Promise.resolve(hit.v);
  const p = wdb()
    .$queryRawUnsafe<{ d: Date | null }[]>(
      "SELECT `postedAt` AS `d` FROM `WorldJob` FORCE INDEX (`WorldJob_closedAt_postedAt_firstSeenAt_idx`) WHERE `closedAt` IS NULL AND `postedAt` IS NOT NULL ORDER BY `postedAt` DESC, `firstSeenAt` DESC LIMIT 1 OFFSET " + Math.max(0, Math.floor(n)),
    )
    .then((r) => r[0]?.d ?? null)
    .catch(() => hit?.v ?? null)
    .then((v) => (vpsCutoffs.set(n, { at: Date.now(), v }), v));
  vpsCutoffs.set(n, { at: hit?.at ?? 0, v: hit?.v ?? null, p });
  return p;
}

/** A search count reads at most this many of the newest roles in scope (QA I3 re-measure: a LIKE over ~195k rows took 1 s). */
export const WORLD_SEARCH_WINDOW = 20000;
/**
 * APP-551 · The scoring candidates read a wider window (precise words, one query per pool, cached 5 minutes): measured
 * 30/11 on the local copy (146k rows in a Product Designer's EU + US scope) 0.75 s for 60k rows and 330 distinct roles,
 * against 111 with the 20k search window.
 */
export const WORLD_CANDIDATE_WINDOW = 50000;

/** The scope part of the raw count queries (same predicates as `worldQueryWhere`, without the search). */
function scopeSql(q: WorldFilter): { sql: string; params: (string | Date)[] } {
  const modes = q.modes?.length ? q.modes : ["hybrid", "onsite"];
  const countries = q.countries?.slice(0, 60) ?? null;
  return {
    sql:
      "`closedAt` IS NULL AND `techSlug` IS NULL AND `workMode` IN (" + modes.map(() => "?").join(",") + ")" +
      (countries ? (countries.length ? " AND `country` IN (" + countries.map(() => "?").join(",") + ")" : " AND 1 = 0") : "") +
      (q.since ? " AND (`postedAt` >= ? OR (`postedAt` IS NULL AND `firstSeenAt` >= ?))" : ""),
    params: [...modes, ...(countries ?? []), ...(q.since ? [q.since, q.since] : [])],
  };
}
const likeTerm = (t: string) => "%" + t.replace(/[\\%_]/g, (m) => "\\" + m) + "%";

/**
 * COUNT over the App's candidate index. Measured 30/11 on ~195k rows: MySQL picked the (closedAt, postedAt) index and read
 * every open row (0.9 s for the US); forcing the (closedAt, techSlug, country, workMode, postedAt) index reads only the
 * matching range (≈ 40 ms). With a search term, only the newest WORLD_SEARCH_WINDOW roles of the scope are searched
 * (≈ 160 ms instead of 1 s); when the scope is bigger, the count is a lower bound (`atLeast`, the menu says "N+").
 */
async function countWithIndex(q: WorldFilter): Promise<{ n: number; atLeast: boolean }> {
  const scope = scopeSql(q);
  const total = await wdb().$queryRawUnsafe<{ n: bigint | number }[]>(
    "SELECT COUNT(*) AS n FROM `WorldJob` FORCE INDEX (`WorldJob_closedAt_techSlug_country_workMode_postedAt_idx`) WHERE " + scope.sql,
    ...scope.params,
  );
  const all = Number(total[0]?.n ?? 0);
  const term = worldTerm(q.q);
  if (!term) return { n: all, atLeast: false };
  const like = likeTerm(term);
  const rows = await wdb().$queryRawUnsafe<{ n: bigint | number }[]>(
    "SELECT COUNT(*) AS n FROM (SELECT `title`, `company` FROM `WorldJob` WHERE " + scope.sql +
      " ORDER BY `postedAt` DESC, `id` DESC LIMIT " + WORLD_SEARCH_WINDOW + ") t WHERE t.`title` LIKE ? OR t.`company` LIKE ?",
    ...scope.params,
    like,
    like,
  );
  return { n: Number(rows[0]?.n ?? 0), atLeast: all > WORLD_SEARCH_WINDOW };
}

/** How many open roles match `q` (for the "Origem" filter's count). Kept 5 minutes per query. */
const counts = new Map<string, { at: number; v: { n: number; atLeast: boolean } }>();
export async function countWorldRows(q: WorldFilter): Promise<{ n: number; atLeast: boolean }> {
  if (!worldEnabled()) return { n: 0, atLeast: false };
  // Day precision for "since", so the cache key (and the count) holds for the 5 minutes.
  const day = q.since ? new Date(Math.floor(q.since.getTime() / 86_400_000) * 86_400_000) : null;
  const norm = { ...q, since: day };
  const key = JSON.stringify(worldQueryWhere(norm));
  const hit = counts.get(key);
  if (hit && Date.now() - hit.at < 300_000) return hit.v;
  try {
    const v = await countWithIndex(norm);
    if (counts.size > 500) counts.clear();
    counts.set(key, { at: Date.now(), v });
    return v;
  } catch (e) {
    markWorldDown(e);
    return { n: 0, atLeast: false };
  }
}

/**
 * Countries to read Worldwide roles from, from the wizard answers (APP-546 B): where the person can work, where they would
 * move, the countries of their cities, and their own country. null = any country (they would move anywhere, or nothing is
 * known). Remote-only people get [] (no hybrid / on-site roles to read).
 */
export function worldCandidateScope(prefs: ProfilePrefs | null, ownCountry: string | null): { countries: string[] | null; modes: WorldMode[] | null; skip: boolean } {
  const accepts = prefs?.workplaces?.length ? prefs.workplaces : null;
  if (accepts && !accepts.some((w) => w === "HYBRID" || w === "ONSITE")) return { countries: [], modes: null, skip: true };
  const modes: WorldMode[] | null = accepts ? accepts.flatMap((w) => (w === "HYBRID" ? ["hybrid" as const] : w === "ONSITE" ? ["onsite" as const] : [])) : null;
  if (prefs?.relocate === "any") return { countries: null, modes, skip: false };
  const set = new Set<string>();
  for (const c of expandRegions(prefs?.workCountries)) set.add(c);
  if (prefs?.relocate === "countries") for (const c of expandRegions(prefs.relocateCountries)) set.add(c);
  for (const c of prefs?.cities ?? []) if (c.country && /^[A-Z]{2}$/.test(c.country)) set.add(c.country);
  if (ownCountry && /^[A-Z]{2}$/i.test(ownCountry)) set.add(ownCountry.toUpperCase());
  return { countries: set.size ? [...set].sort() : null, modes, skip: false };
}

/** One Worldwide role with its description unpacked (panel, prepare, save); null when the section is off, down or unknown. */
export async function getWorldRole(slug: string) {
  if (!worldEnabled()) return null;
  try {
    const { getWorldJob } = await import("@/lib/world/queries");
    return await getWorldJob(slug);
  } catch (e) {
    markWorldDown(e);
    console.error("[world-feed]", e instanceof Error ? e.message : e);
    return null;
  }
}

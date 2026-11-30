import { classifyTitle } from "@/lib/job-taxonomy";
import { wdb, worldEnabled, markWorldDown } from "@/lib/world/db";
import type { Prisma } from "@/generated/prisma-world";
import { expandRegions, type ProfilePrefs } from "@/lib/jobs/job-eligibility";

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
const SLUG = /^[a-z0-9][a-z0-9-]{0,185}$/;

export const worldRowSlug = (slug: string) => WORLD_PREFIX + slug;
export function parseWorldRowSlug(rowSlug: string): string | null {
  if (!rowSlug.startsWith(WORLD_PREFIX)) return null;
  const slug = rowSlug.slice(WORLD_PREFIX.length);
  return SLUG.test(slug) ? slug : null;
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
  take: number;
  /** Keyset cursor: the id of the last row of the previous page (order: postedAt desc, id desc). */
  after?: string | null;
};

const EN = new Intl.DisplayNames(["en"], { type: "region" });

/** The where clause of a world query (pure, tested). Never returns mirrored remote roles. */
export function worldQueryWhere(q: Pick<WorldQuery, "countries" | "modes" | "q">): Prisma.WorldJobWhereInput {
  const term = (q.q ?? "").replace(/\s+/g, " ").trim().slice(0, 80);
  const modes = q.modes?.length ? q.modes : (["hybrid", "onsite"] as WorldMode[]);
  return {
    closedAt: null,
    techSlug: null,
    workMode: { in: modes },
    ...(q.countries ? { country: { in: q.countries.slice(0, 60) } } : {}),
    ...(term ? { OR: [{ title: { contains: term } }, { company: { contains: term } }] } : {}),
  };
}

/**
 * Rows after `last` in the order postedAt desc, id desc (MySQL sorts NULL dates last in a descending order): older date, or
 * the same date and a smaller id, or no date at all; after a row without a date, only rows without a date and a smaller id.
 */
export function worldKeyset(last: { id: string; postedAt: Date | null }): Prisma.WorldJobWhereInput {
  if (!last.postedAt) return { postedAt: null, id: { lt: last.id } };
  return { OR: [{ postedAt: { lt: last.postedAt } }, { postedAt: last.postedAt, id: { lt: last.id } }, { postedAt: null }] };
}

const select = { id: true, slug: true, company: true, title: true, location: true, country: true, workMode: true, salary: true, summary: true, postedAt: true, firstSeenAt: true, facts: true } as const;

/** The place line: the board's location, or the country's name when the board only gave a work mode ("Hybrid") or nothing. */
export function worldPlace(location: string, country: string): string {
  const loc = location.trim();
  if (loc && !/^(hybrid|on-?site|in[- ]office|remote|office)$/i.test(loc)) return loc;
  return country ? EN.of(country) ?? country : "";
}

/** One world role shaped like a SOJI job for the shared match engine (title, categories, location) and the list. */
function toRow(r: { id: string; slug: string; company: string; title: string; location: string; country: string; workMode: string; salary: string | null; summary: string; postedAt: Date | null; firstSeenAt: Date; facts: unknown }) {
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
  };
}
export type WorldRow = ReturnType<typeof toRow>;

/** Open Worldwide roles matching `q`, newest first, bounded by `take`. [] when the section is off or the database is down. */
export async function loadWorldRows(q: WorldQuery): Promise<WorldRow[]> {
  if (!worldEnabled()) return [];
  try {
    // Keyset page (measured 30/11 on ~195k rows: Prisma's own `cursor` turned into a sort over every matching row, 1.6 s;
    // the explicit (postedAt, id) condition reads the index from where the last page stopped).
    let keyset: Prisma.WorldJobWhereInput | null = null;
    if (q.after) {
      const last = await wdb().worldJob.findUnique({ where: { id: q.after }, select: { id: true, postedAt: true } });
      if (!last) return [];
      keyset = worldKeyset(last);
    }
    const base = worldQueryWhere(q);
    const rows = await wdb().worldJob.findMany({
      where: keyset ? { AND: [base, keyset] } : base,
      orderBy: [{ postedAt: "desc" }, { id: "desc" }],
      take: q.take,
      select,
    });
    return rows.map(toRow);
  } catch (e) {
    markWorldDown();
    console.error("[world-feed]", e instanceof Error ? e.message : e);
    return [];
  }
}

/**
 * COUNT over the App's candidate index. Measured 30/11 on ~195k rows: MySQL picked the (closedAt, postedAt) index and read
 * every open row (0.9 s for the US); forcing the (closedAt, techSlug, country, workMode, postedAt) index reads only the
 * matching range (≈ 40 ms). A search term goes through Prisma (rare, and the term narrows the rows anyway).
 */
async function countWithIndex(q: Pick<WorldQuery, "countries" | "modes" | "q">, where: Prisma.WorldJobWhereInput): Promise<number> {
  if ((q.q ?? "").trim()) return wdb().worldJob.count({ where });
  const modes = q.modes?.length ? q.modes : ["hybrid", "onsite"];
  const countries = q.countries?.slice(0, 60) ?? null;
  const params: string[] = [...modes, ...(countries ?? [])];
  const sql =
    "SELECT COUNT(*) AS n FROM `WorldJob` FORCE INDEX (`WorldJob_closedAt_techSlug_country_workMode_postedAt_idx`) " +
    "WHERE `closedAt` IS NULL AND `techSlug` IS NULL AND `workMode` IN (" + modes.map(() => "?").join(",") + ")" +
    (countries ? (countries.length ? " AND `country` IN (" + countries.map(() => "?").join(",") + ")" : " AND 1 = 0") : "");
  const rows = await wdb().$queryRawUnsafe<{ n: bigint | number }[]>(sql, ...params);
  return Number(rows[0]?.n ?? 0);
}

/** How many open roles match `q` (for the "Origem" filter's count). Kept 5 minutes per query. */
const counts = new Map<string, { at: number; n: number }>();
export async function countWorldRows(q: Pick<WorldQuery, "countries" | "modes" | "q">): Promise<number> {
  if (!worldEnabled()) return 0;
  const where = worldQueryWhere(q);
  const key = JSON.stringify(where);
  const hit = counts.get(key);
  if (hit && Date.now() - hit.at < 300_000) return hit.n;
  try {
    const n = await countWithIndex(q, where);
    if (counts.size > 500) counts.clear();
    counts.set(key, { at: Date.now(), n });
    return n;
  } catch {
    markWorldDown();
    return 0;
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
    markWorldDown();
    console.error("[world-feed]", e instanceof Error ? e.message : e);
    return null;
  }
}

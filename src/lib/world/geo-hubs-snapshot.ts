import { CITIES, citiesOf, type City } from "@/lib/tech-jobs/cities";
import { GEO_HUB_LIMIT, type WorldCitySummary } from "./geo-hub-paths";

/*
 * Snapshot side of the Worldwide city hubs (geo-hubs.ts), run by scripts/world-city-snapshots.ts: its own cron line and lock,
 * not inside the 10-minute snapshot job (QA B 2026-12-05: 80 full-text reads there could hold that job's lock for half an hour).
 */

/** Words of a city name the InnoDB full-text index holds (3+ letters); a spelling with a shorter word is left out. */
export function cityFtQuery(c: City): string | null {
  const terms = c.match.filter((m) => m.split(/[\s-]+/).every((w) => w.length >= 3)).map((m) => `"${m.replace(/"/g, "")}"`);
  return terms.length ? terms.join(" ") : null;
}

/** Per city: the summary pages read, plus when it was last read and whether that read failed. */
export type CityEntry = WorldCitySummary & { at?: string; failed?: string };
export type CityRead = (c: City) => Promise<WorldCitySummary>;

/**
 * Refreshes the cities whose value is older than `maxAgeMs` (failed ones first, then the oldest), until the time budget is
 * spent. A failed city keeps its previous numbers, is marked `failed` and is tried again on the next run; nothing is reported
 * as done unless every city succeeded. Pure orchestration: `read` does the database work.
 */
export async function refreshWorldCities(
  previous: Record<string, CityEntry>,
  read: CityRead,
  opts: { budgetMs: number; maxAgeMs: number; now?: () => number },
): Promise<{ cities: Record<string, CityEntry>; refreshed: number; failed: number; complete: boolean }> {
  const now = opts.now ?? Date.now;
  const start = now();
  const out: Record<string, CityEntry> = { ...previous };
  const age = (slug: string) => (out[slug]?.at ? start - Date.parse(out[slug].at!) : Infinity);
  const due = CITIES.filter((c) => cityFtQuery(c) && (out[c.slug]?.failed || age(c.slug) > opts.maxAgeMs))
    .sort((a, b) => Number(!!out[b.slug]?.failed) - Number(!!out[a.slug]?.failed) || age(b.slug) - age(a.slug));
  let refreshed = 0;
  let failed = 0;
  for (const c of due) {
    if (now() - start > opts.budgetMs) break;
    try {
      const v = await read(c);
      out[c.slug] = { ...v, at: new Date(now()).toISOString() };
      refreshed++;
    } catch (e) {
      failed++;
      const prev = previous[c.slug];
      out[c.slug] = { n: prev?.n ?? 0, ids: prev?.ids ?? [], at: prev?.at, failed: e instanceof Error ? e.message.slice(0, 80) : "error" };
    }
  }
  const complete = CITIES.every((c) => !cityFtQuery(c) || (out[c.slug]?.at && !out[c.slug]?.failed && age(c.slug) <= opts.maxAgeMs));
  return { cities: out, refreshed, failed, complete };
}

type RawDb = { $queryRawUnsafe<T = unknown>(q: string, ...v: unknown[]): Promise<T> };
const parse = (v: unknown) => (typeof v === "string" ? (() => { try { return JSON.parse(v); } catch { return []; } })() : v);

/**
 * One city on the VPS store (needs the FULLTEXT index WorldJob_location_idx), each statement capped at `capS` seconds:
 *  - count: full-text match + open + the city's country (no sort);
 *  - newest ids: first the newest 2,000 open roles of the country by the (closedAt, country, postedAt, firstSeenAt) index,
 *    matched with the hub's own matcher (citiesOf): no full-text sort, so London or Paris cost no filesort (EXPLAIN 2026-12-05);
 *    only a small city (count under 20,000) with too few hits there falls back to the full-text read sorted by date.
 */
export function cityReader(db: RawDb, capS = 20): CityRead {
  const cap = (sql: string) => `SET STATEMENT max_statement_time=${capS} FOR ${sql}`;
  return async (c) => {
    const q = cityFtQuery(c)!;
    const [{ n }] = await db.$queryRawUnsafe<{ n: bigint | number }[]>(
      cap("SELECT COUNT(*) AS n FROM `WorldJob` WHERE MATCH(`location`) AGAINST (? IN BOOLEAN MODE) AND `closedAt` IS NULL AND `country` = ?"),
      q, c.country,
    );
    const pick = (rows: { id: string; location: string; countries: unknown }[]) =>
      rows.filter((r) => citiesOf(r.location, parse(r.countries)).includes(c.slug)).slice(0, GEO_HUB_LIMIT * 2).map((r) => r.id);
    let ids = pick(await db.$queryRawUnsafe<{ id: string; location: string; countries: unknown }[]>(
      cap("SELECT `id`, `location`, `countries` FROM `WorldJob` FORCE INDEX (`WorldJob_closedAt_country_postedAt_firstSeenAt_idx`) WHERE `closedAt` IS NULL AND `country` = ? ORDER BY `postedAt` DESC, `firstSeenAt` DESC LIMIT 2000"),
      c.country,
    ));
    if (ids.length < GEO_HUB_LIMIT && Number(n) < 20_000) {
      ids = pick(await db.$queryRawUnsafe<{ id: string; location: string; countries: unknown }[]>(
        cap("SELECT `id`, `location`, `countries` FROM `WorldJob` WHERE MATCH(`location`) AGAINST (? IN BOOLEAN MODE) AND `closedAt` IS NULL AND `country` = ? ORDER BY `postedAt` DESC, `firstSeenAt` DESC LIMIT 200"),
        q, c.country,
      ));
    }
    return { n: Number(n), ids };
  };
}

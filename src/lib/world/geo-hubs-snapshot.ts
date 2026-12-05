import { CITIES, citiesOf, type City } from "@/lib/tech-jobs/cities";
import { wdb } from "./db";
import { worldOnVps } from "./store";
import { GEO_HUB_LIMIT, type WorldCitySummary } from "./geo-hub-paths";

/* Snapshot side of the Worldwide city hubs (geo-hubs.ts), kept apart so scripts/world-snapshots.ts loads no site database client. */

/** Words of a city name the InnoDB full-text index holds (3+ letters); a spelling with a shorter word is left out. */
export function cityFtQuery(c: City): string | null {
  const terms = c.match.filter((m) => m.split(/[\s-]+/).every((w) => w.length >= 3)).map((m) => `"${m.replace(/"/g, "")}"`);
  return terms.length ? terms.join(" ") : null;
}

/**
 * Snapshot `worldCities` (VPS only: needs the FULLTEXT index WorldJob_location_idx). Per hub city one COUNT and one newest-ids
 * read, both with MATCH(location) + closedAt + the city's country, each capped at 20 s; a city whose read fails keeps its
 * previous value. Runs from scripts/world-snapshots.ts every 6 hours. The count is the full-text match (it can include a
 * same-name place in the same country); the listed ids are checked with the hub's own matcher (citiesOf).
 */
export async function computeWorldCities(previous: Record<string, WorldCitySummary> = {}): Promise<Record<string, WorldCitySummary>> {
  if (!worldOnVps()) return previous;
  const db = wdb();
  const out: Record<string, WorldCitySummary> = {};
  for (const c of CITIES) {
    const q = cityFtQuery(c);
    if (!q) continue;
    try {
      const [{ n }] = await db.$queryRawUnsafe<{ n: bigint }[]>(
        "SET STATEMENT max_statement_time=20 FOR SELECT COUNT(*) AS n FROM `WorldJob` WHERE MATCH(`location`) AGAINST (? IN BOOLEAN MODE) AND `closedAt` IS NULL AND `country` = ?",
        q, c.country,
      );
      const rows = await db.$queryRawUnsafe<{ id: string; location: string; countries: unknown }[]>(
        "SET STATEMENT max_statement_time=20 FOR SELECT `id`, `location`, `countries` FROM `WorldJob` WHERE MATCH(`location`) AGAINST (? IN BOOLEAN MODE) AND `closedAt` IS NULL AND `country` = ? ORDER BY `postedAt` DESC, `firstSeenAt` DESC LIMIT 200",
        q, c.country,
      );
      const parse = (v: unknown) => (typeof v === "string" ? (() => { try { return JSON.parse(v); } catch { return []; } })() : v);
      const ids = rows.filter((r) => citiesOf(r.location, parse(r.countries)).includes(c.slug)).slice(0, GEO_HUB_LIMIT * 2).map((r) => r.id);
      out[c.slug] = { n: Number(n), ids };
    } catch (e) {
      console.error("[snap] world city failed", c.slug, e instanceof Error ? e.message.slice(0, 120) : "error");
      if (previous[c.slug]) out[c.slug] = previous[c.slug];
    }
  }
  return out;
}

/**
 * Computes the Worldwide Jobs snapshots (filter counts, visa countries, last check, pay markets, common list counts) into WorldCrawlState rows `snap:<name>`.
 * Runs on the world VPS every 10 minutes (cron); pages on the VPS store only read the rows (queries.ts readSnapshot).
 *   WORLD_DATABASE_URL=... WORLD_DB_LIMIT_GB=150 APP_DB=mysql npx tsx scripts/world-snapshots.ts
 */
import { computeFacets, computeLastChecked, computeSitemapStarts, computeVisaCountries, readSnapshot, warmWorldCounts, writeSnapshot, type SitemapStarts } from "@/lib/world/queries";
import { computeWorldPayMarkets, marketsSnapshot } from "@/lib/world/pay-market";
import { computeCitySummaries } from "@/lib/tech-jobs/cities";
import { computeWorldCities } from "@/lib/world/geo-hubs-snapshot";
import type { WorldCitySummary } from "@/lib/world/geo-hub-paths";
import { backfillCountryCodes } from "@/lib/country-backfill";
import { wdb } from "@/lib/world/db";

async function main() {
  const t0 = Date.now();
  const facets = await computeFacets();
  await writeSnapshot("facets", facets);
  await writeSnapshot("visaCountries", await computeVisaCountries());
  await writeSnapshot("lastChecked", (await computeLastChecked())?.toISOString() ?? null);
  // Pay-against-the-market medians and the common list counts, moved off the shared host (2026-12-01).
  await writeSnapshot("payMarkets", marketsSnapshot(await computeWorldPayMarkets()));
  await writeSnapshot("cities", await computeCitySummaries());
  const counts = await warmWorldCounts(facets.country.slice(0, 20).map((c) => c.code));
  console.log(`[snap] counts refreshed: ${counts}`);
  // Sitemap file starts (queries.ts worldSitemapPage): one ordered pass over the open roles, so every 6 hours, not every run.
  const starts = await readSnapshot<SitemapStarts | null>("sitemapStarts", null);
  if (!starts || Date.now() - Date.parse(starts.at) > 6 * 3_600_000) {
    const next = await computeSitemapStarts();
    await writeSnapshot("sitemapStarts", next);
    console.log(`[snap] sitemap starts: ${next.starts.length} files`);
  }
  // Worldwide city hubs (geo-hubs.ts): 40 full-text counts, so every 6 hours like the sitemap starts. Written whether or not
  // the world_geo_hubs switch is on, so the pages have numbers the moment it is turned on.
  const cityState = await readSnapshot<{ at: string } | null>("worldCitiesAt", null);
  if (!cityState || Date.now() - Date.parse(cityState.at) > 6 * 3_600_000) {
    const prev = await readSnapshot<Record<string, WorldCitySummary>>("worldCities", {});
    const next = await computeWorldCities(prev);
    await writeSnapshot("worldCities", next);
    await writeSnapshot("worldCitiesAt", { at: new Date().toISOString() });
    console.log(`[snap] world cities: ${Object.keys(next).length}`);
  }
  // Old ISO codes (FX for France…) from loaded rows; moved here from the site's start (world/migrate.ts). A full LIKE scan,
  // so once a day (the first run after 03:00 UTC).
  if (new Date().getUTCHours() === 3) console.log(`[snap] country codes repaired: ${await backfillCountryCodes(wdb(), "WorldJob")}`);
  console.log(`[snap] done in ${Math.round((Date.now() - t0) / 1000)} s`, JSON.stringify(facets.mode));
  await wdb().$disconnect();
}

if (process.argv[1]?.endsWith("world-snapshots.ts")) main().catch((e) => { console.error(e); process.exit(1); });

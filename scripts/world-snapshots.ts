/**
 * Computes the Worldwide Jobs snapshots (filter counts, visa countries, last check, pay markets, common list counts) into WorldCrawlState rows `snap:<name>`.
 * Runs on the world VPS every 10 minutes (cron); pages on the VPS store only read the rows (queries.ts readSnapshot).
 *   WORLD_DATABASE_URL=... WORLD_DB_LIMIT_GB=150 APP_DB=mysql npx tsx scripts/world-snapshots.ts
 */
import { computeFacets, computeLastChecked, computeWorldOwnOpen, computeSitemapStarts, computeVisaCountries, readSnapshot, warmWorldCounts, writeSnapshot, type SitemapStarts } from "@/lib/world/queries";
import { computeWorldPayMarkets, marketsSnapshot } from "@/lib/world/pay-market";
import { computeCitySummaries } from "@/lib/tech-jobs/cities";
import { backfillCountryCodes } from "@/lib/country-backfill";
import { wdb } from "@/lib/world/db";
import { afterWorldWrite, purgeClosedPostings, reconcileApp } from "@/lib/world/app-facets";
import { computeAppCities, computeAppCube, writeAppCube } from "@/lib/app/world-counts";

async function main() {
  const t0 = Date.now();
  const facets = await computeFacets();
  await writeSnapshot("facets", facets);
  await writeSnapshot("visaCountries", await computeVisaCountries());
  await writeSnapshot("lastChecked", (await computeLastChecked())?.toISOString() ?? null);
  // Onda 2 · the section's own open roles (Tech & Startups mirrors left out) for the site's daily numbers (site-numbers.ts).
  await writeSnapshot("ownOpen", await computeWorldOwnOpen());
  // Pay-against-the-market medians and the common list counts, moved off the shared host (2026-12-01).
  await writeSnapshot("payMarkets", marketsSnapshot(await computeWorldPayMarkets()));
  await writeSnapshot("cities", await computeCitySummaries());
  // APP-553 · the App's filter counts (country × mode × kinds × areas × sectors × level × visa × salary × new) and top cities.
  const cube = await writeAppCube(await computeAppCube());
  await writeSnapshot("appCities", await computeAppCities());
  console.log(`[snap] app cube ${cube.version}: ${cube.cells} cells in ${cube.countries} country rows, largest ${cube.largestKB} KB`);
  // Posting rows of roles that closed since the last run (APP-553 B1), in bounded batches.
  console.log(`[snap] app postings removed: ${await purgeClosedPostings()}`);
  // Safety net for the App's postings and appReg (APP-553 R4): 20 000 roles per run, rotating cursor.
  console.log(`[snap] app reconcile: ${JSON.stringify(await reconcileApp())}`);
  const counts = await warmWorldCounts(facets.country.slice(0, 20).map((c) => c.code));
  console.log(`[snap] counts refreshed: ${counts}`);
  // Sitemap file starts (queries.ts worldSitemapPage): one ordered pass over the open roles, so every 6 hours, not every run.
  const starts = await readSnapshot<SitemapStarts | null>("sitemapStarts", null);
  if (!starts || Date.now() - Date.parse(starts.at) > 6 * 3_600_000) {
    const next = await computeSitemapStarts();
    await writeSnapshot("sitemapStarts", next);
    console.log(`[snap] sitemap starts: ${next.starts.length} files`);
  }
  // Worldwide city hubs: their own job and lock (scripts/world-city-snapshots.ts), not here (QA B 2026-12-05).
  // Old ISO codes (FX for France…) from loaded rows; moved here from the site's start (world/migrate.ts). A full LIKE scan,
  // so once a day (the first run after 03:00 UTC).
  if (new Date().getUTCHours() === 3) console.log(`[snap] country codes repaired: ${await backfillCountryCodes(wdb(), "WorldJob", afterWorldWrite)}`);
  console.log(`[snap] done in ${Math.round((Date.now() - t0) / 1000)} s`, JSON.stringify(facets.mode));
  await wdb().$disconnect();
}

if (process.argv[1]?.endsWith("world-snapshots.ts")) main().catch((e) => { console.error(e); process.exit(1); });

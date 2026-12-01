/**
 * Computes the Worldwide Jobs snapshots (filter counts, visa countries, last check, pay markets, common list counts) into WorldCrawlState rows `snap:<name>`.
 * Runs on the world VPS every 10 minutes (cron); pages on the VPS store only read the rows (queries.ts readSnapshot).
 *   WORLD_DATABASE_URL=... WORLD_DB_LIMIT_GB=150 APP_DB=mysql npx tsx scripts/world-snapshots.ts
 */
import { computeFacets, computeLastChecked, computeVisaCountries, warmWorldCounts, writeSnapshot } from "@/lib/world/queries";
import { computeWorldPayMarkets, marketsSnapshot } from "@/lib/world/pay-market";
import { wdb } from "@/lib/world/db";

async function main() {
  const t0 = Date.now();
  const facets = await computeFacets();
  await writeSnapshot("facets", facets);
  await writeSnapshot("visaCountries", await computeVisaCountries());
  await writeSnapshot("lastChecked", (await computeLastChecked())?.toISOString() ?? null);
  // Pay-against-the-market medians and the common list counts, moved off the shared host (2026-12-01).
  await writeSnapshot("payMarkets", marketsSnapshot(await computeWorldPayMarkets()));
  const counts = await warmWorldCounts(facets.country.slice(0, 20).map((c) => c.code));
  console.log(`[snap] counts refreshed: ${counts}`);
  console.log(`[snap] done in ${Math.round((Date.now() - t0) / 1000)} s`, JSON.stringify(facets.mode));
  await wdb().$disconnect();
}

if (process.argv[1]?.endsWith("world-snapshots.ts")) main().catch((e) => { console.error(e); process.exit(1); });

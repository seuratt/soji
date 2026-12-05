/**
 * Weekly: rebuilds the "most searched" countries of the Worldwide header menu (src/lib/world/nav-searched.ts) from our own
 * page counter (last 7 days) and, when given, a Search Console CSV export saved locally. Not scheduled; see
 * docs/RUNBOOK_WORLD_GEO_BACKFILL.md. Makes no external calls.
 *
 *   npx tsx scripts/world-nav-searched.ts [--gsc path/to/Queries.csv] [--gsc path/to/Pages.csv] [--days 7] [--apply]
 *
 * Dry run unless --apply: prints the ranking. --apply stores it in AppSetting `world_nav_searched` ("PT,BR,…"), which the menu
 * reads within 10 minutes; fewer than 5 countries with data leaves the setting untouched (the default list stays).
 */
import { readFileSync } from "node:fs";
import { NAV_SEARCHED_KEY, parseGscCsv, rankSearched } from "@/lib/world/nav-searched";

async function main() {
  const apply = process.argv.includes("--apply");
  const daysArg = process.argv.indexOf("--days");
  const days = Math.min(Math.max(Number(daysArg > 0 ? process.argv[daysArg + 1] : 7) || 7, 1), 90);
  const gscFiles = process.argv.flatMap((a, i) => (a === "--gsc" && process.argv[i + 1] ? [process.argv[i + 1]] : []));
  const gsc = gscFiles.flatMap((f) => parseGscCsv(readFileSync(f, "utf8")));
  const { prisma } = await import("@/lib/prisma");
  const since = new Date(Date.now() - days * 86_400_000);
  // Indexed on (day, path, …): a LIKE on three path prefixes over at most 90 days of daily rows.
  const rows = await prisma.$queryRawUnsafe<{ path: string; n: bigint | number }[]>(
    "SELECT `path`, SUM(`count`) AS n FROM `PageHit` WHERE `day` >= ? AND (`path` LIKE '/jobs/worldwide/country/%' OR `path` LIKE '/jobs/worldwide/visa-sponsorship/%' OR `path` LIKE '/jobs/country/%') GROUP BY `path`",
    since,
  );
  const ranked = rankSearched(rows.map((r) => ({ path: r.path, n: Number(r.n) })), gsc);
  console.log(`[nav-searched] ${rows.length} counted paths, ${gsc.length} GSC rows → ${ranked ? ranked.join(",") : "not enough data (default list kept)"}`);
  if (apply && ranked) {
    await prisma.appSetting.upsert({ where: { key: NAV_SEARCHED_KEY }, create: { key: NAV_SEARCHED_KEY, value: ranked.join(",") }, update: { value: ranked.join(",") } });
    console.log(`[nav-searched] stored in AppSetting ${NAV_SEARCHED_KEY}`);
  } else if (!apply) console.log("[nav-searched] DRY RUN (nothing written); pass --apply");
  await prisma.$disconnect();
}

if (process.argv[1]?.endsWith("world-nav-searched.ts")) main().catch((e) => { console.error(e instanceof Error ? e.message : e); process.exit(1); });

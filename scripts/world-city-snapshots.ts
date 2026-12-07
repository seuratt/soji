/**
 * Snapshot `worldCities` for the Worldwide city hubs (src/lib/world/geo-hubs*.ts). Its own job and lock, apart from the
 * 10-minute snapshots (QA B 2026-12-05). Proposed cron on the VPS (Pedro adds it; this script never touches cron):
 *   17,47 * * * *  cd /opt/soji-world/app && … npx tsx scripts/world-city-snapshots.ts   (not between 21:45 and 23:30 UTC)
 * Each run refreshes the cities older than 6 h (failed ones first) within a time budget (WORLD_CITY_BUDGET_S, default 240 s,
 * every statement capped at 20 s), merges them into the previous snapshot and writes it; a failed city keeps its last numbers
 * and is retried on the next run (30 minutes later), and the run is reported complete only when every city succeeded.
 */
import { closeSync, existsSync, openSync, readFileSync, statSync, unlinkSync, writeSync, mkdirSync } from "node:fs";
import { cityReader, refreshWorldCities, type CityEntry } from "@/lib/world/geo-hubs-snapshot";

const LOCK = "logs/world-city-snapshots.lock";

/** One run at a time; a lock older than an hour is from a crashed run and is taken over. */
export function takeLock(path = LOCK, now = Date.now()): boolean {
  mkdirSync("logs", { recursive: true });
  if (existsSync(path) && now - statSync(path).mtimeMs > 3_600_000) unlinkSync(path);
  try {
    const fd = openSync(path, "wx");
    writeSync(fd, String(process.pid));
    closeSync(fd);
    return true;
  } catch {
    return false;
  }
}

/** Never during the nightly load and snapshot window. */
export const quietHours = (d: Date) => {
  const m = d.getUTCHours() * 60 + d.getUTCMinutes();
  return m >= 21 * 60 + 45 && m < 23 * 60 + 30;
};

async function main() {
  if (quietHours(new Date())) return console.log("[cities] nightly load window, skipped");
  if (!takeLock()) return console.log(`[cities] another run holds ${LOCK} (pid ${readFileSync(LOCK, "utf8")}), skipped`);
  const { wdb } = await import("@/lib/world/db");
  const { readSnapshot, writeSnapshot } = await import("@/lib/world/queries");
  try {
    const prev = await readSnapshot<Record<string, CityEntry>>("worldCities", {});
    const budgetMs = Math.max(30, Number(process.env.WORLD_CITY_BUDGET_S) || 240) * 1000;
    const r = await refreshWorldCities(prev, cityReader(wdb()), { budgetMs, maxAgeMs: 6 * 3_600_000 });
    if (r.refreshed || r.failed) await writeSnapshot("worldCities", r.cities);
    await writeSnapshot("worldCitiesRun", { at: new Date().toISOString(), refreshed: r.refreshed, failed: r.failed, complete: r.complete });
    console.log(`[cities] refreshed ${r.refreshed}, failed ${r.failed}, complete ${r.complete}`);
  } finally {
    unlinkSync(LOCK);
    await wdb().$disconnect();
  }
}

if (process.argv[1]?.endsWith("world-city-snapshots.ts")) main().catch((e) => { console.error(e instanceof Error ? e.message : e); process.exit(1); });

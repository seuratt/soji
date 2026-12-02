/**
 * APP-553 · Fills the App's filter facets (src/lib/world/app-facets.ts) on Worldwide rows stored before them, or by an older
 * rule version: `npx tsx scripts/world-app-facets.ts` with WORLD_DATABASE_URL. Safe to run again (only rows below
 * APP_FACETS_VERSION are read). Manual run only (no cron). Refuses non-local databases unless ALLOW_REMOTE=1 (on the server).
 */
import { backfillAppFacets } from "@/lib/world/app-facets";

const url = process.env.WORLD_DATABASE_URL;
if (process.env.ALLOW_REMOTE !== "1" && (!url || !/@(127\.0\.0\.1|localhost)[:/]/.test(url))) throw new Error("Runs only against a local world database (set ALLOW_REMOTE=1 on the server)");
(async () => {
  let read = 0;
  const t = Date.now();
  for (let done = false; !done; ) {
    const r = await backfillAppFacets(1000);
    read += r.read;
    done = r.done;
    if (read % 20000 < 1000) console.log(JSON.stringify({ read, seconds: Math.round((Date.now() - t) / 1000) }));
  }
  console.log(JSON.stringify({ done: true, read, seconds: Math.round((Date.now() - t) / 1000) }));
  process.exit(0);
})();

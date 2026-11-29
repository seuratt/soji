/**
 * Fills the signals read from descriptions (visa, salary, office days) on Worldwide rows stored before they existed:
 * `npx tsx scripts/world-backfill-signals.ts` with DATABASE_URL (TechJob text of mirrored remote roles) and WORLD_DATABASE_URL.
 * Safe to run again: only rows whose values change are written. Refuses non-local databases unless ALLOW_REMOTE=1.
 */
import { backfillWorldSignals } from "@/lib/world/signals";

for (const url of [process.env.DATABASE_URL, process.env.WORLD_DATABASE_URL]) {
  if (process.env.ALLOW_REMOTE !== "1" && (!url || !/@(127\.0\.0\.1|localhost)[:/]/.test(url))) throw new Error("Backfill runs only against local databases (set ALLOW_REMOTE=1 on the server)");
}
(async () => {
  let cursor: string | null = "";
  let read = 0, changed = 0;
  const t = Date.now();
  while (cursor !== null) {
    const r = await backfillWorldSignals(cursor);
    read += r.read; changed += r.changed; cursor = r.next;
    if (read % 5000 < 500) console.log(JSON.stringify({ read, changed, seconds: Math.round((Date.now() - t) / 1000) }));
  }
  console.log(JSON.stringify({ done: true, read, changed, seconds: Math.round((Date.now() - t) / 1000) }));
  process.exit(0);
})();

/**
 * Local rehearsal of Worldwide Jobs (never production): `npx tsx scripts/world-rehearsal.ts <tech|workday|mirror> [slices]`
 * with DATABASE_URL and WORLD_DATABASE_URL pointing at local copies.
 */
import { crawlSlice } from "@/lib/tech-jobs/crawl";
import { worldWorkdaySlice } from "@/lib/world/workday";
import { mirrorRemote } from "@/lib/world/mirror";

const [what = "workday", n = "1"] = process.argv.slice(2);
for (const url of [process.env.DATABASE_URL, process.env.WORLD_DATABASE_URL]) {
  if (!url || !/@(127\.0\.0\.1|localhost)[:/]/.test(url)) throw new Error("Rehearsal runs only against local databases");
}
(async () => {
  for (let i = 0; i < Number(n); i++) {
    const t = Date.now();
    const r = what === "tech" ? await crawlSlice() : what === "mirror" ? await mirrorRemote(new Date(), 30_000) : await worldWorkdaySlice();
    console.log(JSON.stringify({ slice: i + 1, seconds: Math.round((Date.now() - t) / 1000), r }));
  }
  process.exit(0);
})();

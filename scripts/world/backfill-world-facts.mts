/**
 * APP-549 · Backfill WorldJob.facts on a LOCAL world database (never production) and print coverage per field and source.
 * `npx tsx scripts/world/backfill-world-facts.mts [--all]` (default: rows without facts only).
 */
import { wdb } from "@/lib/world/db";
import { gunz, type WorkMode } from "@/lib/world/store";
import { factsForWorldJob } from "@/lib/world/facts";
import { readFacts } from "@/lib/jobs/facts";
import { Prisma } from "@/generated/prisma-world";

const url = process.env.WORLD_DATABASE_URL ?? "";
if (!/@(127\.0\.0\.1|localhost)[:/]/.test(url)) throw new Error("Local world database only");
const all = process.argv.includes("--all");
const db = wdb();
let done = 0;
let cursor: string | undefined;
for (;;) {
  const rows = await db.worldJob.findMany({
    where: { techSlug: null, ...(all ? {} : { facts: { equals: Prisma.DbNull } }) },
    select: { id: true, title: true, location: true, countries: true, workMode: true, salary: true, descZ: true },
    orderBy: { id: "asc" },
    take: 500,
    // Without --all the filter drops each updated row, so the next batch is simply the first 500 again (no cursor).
    ...(all && cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
  });
  if (!rows.length) break;
  for (const r of rows) {
    const countries = Array.isArray(r.countries) ? (r.countries as string[]) : [];
    const facts = factsForWorldJob({ title: r.title, location: r.location, countries, workMode: r.workMode as WorkMode, salary: r.salary, description: gunz(r.descZ) });
    await db.worldJob.update({ where: { id: r.id }, data: { facts: facts as unknown as Prisma.InputJsonValue } });
  }
  done += rows.length;
  cursor = rows[rows.length - 1].id;
}
// Coverage over open, non-mirrored roles.
const open = await db.worldJob.findMany({ where: { closedAt: null, techSlug: null }, select: { facts: true, source: true } });
const cov: Record<string, number> = { types: 0, workplace: 0, locations: 0, cities: 0, salary: 0, salaryPeriod: 0, visaYes: 0, visaNo: 0, timezone: 0 };
for (const o of open) {
  const f = readFacts(o.facts);
  if (f.employmentTypes.length) cov.types++;
  if (f.workplace.length) cov.workplace++;
  if (f.locations.length) cov.locations++;
  if (f.locations.some((l) => l.city)) cov.cities++;
  if (f.salary) cov.salary++;
  if (f.salary?.period) cov.salaryPeriod++;
  if (f.visaSponsorship === "YES") cov.visaYes++;
  if (f.visaSponsorship === "NO") cov.visaNo++;
  if (f.timezoneOverlap) cov.timezone++;
}
const pct = (n: number) => `${((100 * n) / Math.max(1, open.length)).toFixed(1)} %`;
console.log(JSON.stringify({ backfilled: done, open: open.length, coverage: Object.fromEntries(Object.entries(cov).map(([k, n]) => [k, `${n} (${pct(n)})`])) }, null, 1));
process.exit(0);

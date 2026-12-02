/**
 * APP-553 L3 · Repairs company names stored with a US tax id in front ("94-1687665 Bank of America…", Workday tenants),
 * in WorldJob and TechJob, and recomputes WorldJob.dedupKey so new postings of the same role still deduplicate.
 * Idempotent; reads only the matching rows (REGEXP on company, in batches of 500). Manual run:
 *   npx tsx scripts/world-clean-company.ts            (local databases)
 *   ALLOW_REMOTE=1 npx tsx scripts/world-clean-company.ts   (on the server, with the owner's ok)
 */
import { prisma } from "@/lib/prisma";
import { wdb } from "@/lib/world/db";
import { dedupKeyOf, type WorkMode } from "@/lib/world/store";
import { stripOrgCode } from "@/lib/tech-jobs/workday/reader";
import { afterWorldWrite } from "@/lib/world/app-facets";

const EIN = "^[0-9]{2}-[0-9]{7}[[:space:]]";

async function main() {
  for (const url of [process.env.DATABASE_URL, process.env.WORLD_DATABASE_URL])
    if (process.env.ALLOW_REMOTE !== "1" && (!url || !/@(127\.0\.0\.1|localhost)[:/]/.test(url))) throw new Error("Local databases only (ALLOW_REMOTE=1 on the server)");
  let world = 0, tech = 0;
  for (;;) {
    const rows = await wdb().$queryRawUnsafe<{ id: string; company: string; title: string; location: string; workMode: string }[]>("SELECT `id`, `company`, `title`, `location`, `workMode` FROM `WorldJob` WHERE `company` REGEXP ? LIMIT 500", EIN);
    if (!rows.length) break;
    for (const r of rows) {
      const company = stripOrgCode(r.company).slice(0, 160);
      await wdb().worldJob.update({ where: { id: r.id }, data: { company, dedupKey: dedupKeyOf(company, r.title, r.location, r.workMode as WorkMode) } });
    }
    // APP-553 R4: the new name may be in a register (appReg) — same refresh as every other writer.
    await afterWorldWrite(rows.map((r) => r.id));
    world += rows.length;
  }
  for (;;) {
    const rows = await prisma.$queryRawUnsafe<{ id: string; company: string }[]>("SELECT `id`, `company` FROM `TechJob` WHERE `company` REGEXP ? LIMIT 500", EIN);
    if (!rows.length) break;
    for (const r of rows) await prisma.techJob.update({ where: { id: r.id }, data: { company: stripOrgCode(r.company).slice(0, 160) } });
    tech += rows.length;
  }
  console.log(JSON.stringify({ world, tech }));
  process.exit(0);
}

void main();

/**
 * APP-553 · Match rate of open roles' companies against the loaded registers (LOCAL databases only), per register country,
 * and a random sample of 50 matches to check by hand for false positives (printed; nothing written).
 *   npx tsx scripts/visa-sponsors/match-rate.ts
 */
import { wdb } from "@/lib/world/db";
import { normalizeCompany } from "@/lib/visa-sponsors/registers";

async function main() {
const url = process.env.WORLD_DATABASE_URL ?? "";
if (!/@(127\.0\.0\.1|localhost)[:/]/.test(url)) throw new Error("Local world database only");
const db = wdb();
const regs = await db.companyVisaSponsor.findMany({ select: { nameNorm: true, country: true, name: true, register: true } });
if (!regs.length) { console.log("No register rows loaded (run download.ts with the owner's ok, then import.ts)."); process.exit(0); }
const byKey = new Map(regs.map((r) => [`${r.nameNorm}|${r.country}`, r]));
for (const country of ["GB", "US", "NL", "CA"]) {
  const roles = await db.worldJob.findMany({ where: { closedAt: null, techSlug: null, country }, select: { company: true }, distinct: ["company"], take: 50_000 });
  const matched = roles.filter((r) => byKey.has(`${normalizeCompany(r.company)}|${country}`));
  console.log(`${country}: ${matched.length}/${roles.length} companies matched (${roles.length ? ((100 * matched.length) / roles.length).toFixed(1) : 0} %)`);
  const sample = matched.sort(() => Math.random() - 0.5).slice(0, 50);
  for (const m of sample) console.log(`  ${m.company}  ⇄  ${byKey.get(`${normalizeCompany(m.company)}|${country}`)!.name}`);
}
process.exit(0);

}

void main();

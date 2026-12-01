/**
 * APP-553 · Match rate of open roles' companies against the active registers (LOCAL databases only), per register country,
 * with the same rules as the App (registers.ts matchKey + sameEmployer: one-word names need the register's city = the role's
 * city), and a deterministic sample of 50 matches to check by hand for false positives (printed; nothing written).
 *   npx tsx scripts/visa-sponsors/match-rate.ts [--real]   (--real: leave out the local synthetic rows)
 */
import { wdb } from "@/lib/world/db";
import { matchKey, sameEmployer } from "@/lib/visa-sponsors/registers";

async function main() {
  const url = process.env.WORLD_DATABASE_URL ?? "";
  if (!/@(127\.0\.0\.1|localhost)[:/]/.test(url)) throw new Error("Local world database only");
  const real = process.argv.includes("--real");
  const db = wdb();
  const all: { country: string; company: string; register: string; city: string | null }[] = [];
  for (const country of ["GB", "US", "NL", "CA"]) {
    const regs = await db.companyVisaSponsor.findMany({ where: { country, active: true }, select: { nameNorm: true, name: true, city: true } });
    if (!regs.length) { console.log(`${country}: no active register rows`); continue; }
    const byName = new Map<string, { name: string; city: string | null }[]>();
    for (const r of regs) byName.set(r.nameNorm, [...(byName.get(r.nameNorm) ?? []), r]);
    const roles = await db.worldJob.findMany({ where: { closedAt: null, techSlug: null, country, ...(real ? { source: { not: "synthetic" } } : {}) }, select: { company: true, appCity: true }, take: 200_000 });
    const companies = new Map<string, { city: string | null; hit: { name: string; city: string | null } | null }>();
    for (const r of roles) {
      if (companies.get(r.company)?.hit) continue;
      const key = matchKey(r.company);
      const hit = key ? (byName.get(key.name) ?? []).find((g) => sameEmployer(key, g.city, r.appCity)) ?? null : null;
      companies.set(r.company, { city: r.appCity, hit });
    }
    const matched = [...companies.entries()].filter(([, v]) => v.hit);
    const oneWordDropped = [...companies.entries()].filter(([c, v]) => !v.hit && matchKey(c)?.oneWord && byName.has(matchKey(c)!.name)).length;
    console.log(`${country}: ${matched.length}/${companies.size} companies matched (${companies.size ? ((100 * matched.length) / companies.size).toFixed(1) : 0} %) · one-word names left out by the city rule: ${oneWordDropped}`);
    for (const [company, v] of matched) all.push({ country, company, register: v.hit!.name, city: v.hit!.city });
  }
  // Deterministic sample: every k-th match in name order.
  const sorted = all.sort((a, b) => (a.country + a.company).localeCompare(b.country + b.company));
  const step = Math.max(1, Math.floor(sorted.length / 50));
  console.log("\nSample:");
  for (const m of sorted.filter((_, i) => i % step === 0).slice(0, 50)) console.log(`  ${m.country} · ${m.company}  ⇄  ${m.register}${m.city ? ` (${m.city})` : ""}`);
  process.exit(0);
}

void main();

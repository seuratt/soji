/**
 * APP-553 B2 · Marks open Worldwide roles whose company is in an active official sponsor register of the role's own
 * country (WorldJob.appReg = 1, else 0) and rewrites their posting rows, so the visa filter and counts read the same state as
 * the tag. Run after scripts/visa-sponsors/import.ts. Manual run only. Local database unless ALLOW_REMOTE=1 (on the server).
 *   npx tsx scripts/visa-sponsors/match.ts
 * It reads the companies of open roles per register country in id order (keyset, 5 000 at a time), never a whole-table
 * aggregate, and writes only rows whose value changes.
 */
import { wdb } from "@/lib/world/db";
import { matchKey, sameEmployer } from "@/lib/visa-sponsors/registers";
import { writePostings } from "@/lib/world/app-facets";

async function main() {
  const url = process.env.WORLD_DATABASE_URL ?? "";
  if (process.env.ALLOW_REMOTE !== "1" && !/@(127\.0\.0\.1|localhost)[:/]/.test(url)) throw new Error("Local world database only (ALLOW_REMOTE=1 on the server)");
  const db = wdb();
  const t = Date.now();
  let changed = 0, matched = 0, read = 0;
  for (const country of ["GB", "US", "NL", "CA"]) {
    const regs = await db.companyVisaSponsor.findMany({ where: { country, active: true }, select: { nameNorm: true, city: true } });
    const byName = new Map<string, (string | null)[]>();
    for (const r of regs) byName.set(r.nameNorm, [...(byName.get(r.nameNorm) ?? []), r.city]);
    let after: string | undefined;
    for (;;) {
      const rows = await db.worldJob.findMany({ where: { country, closedAt: null, techSlug: null, ...(after ? { id: { gt: after } } : {}) }, select: { id: true, company: true, appCity: true, appReg: true }, orderBy: { id: "asc" }, take: 5000 });
      if (!rows.length) break;
      read += rows.length;
      const set1: string[] = [], set0: string[] = [];
      for (const r of rows) {
        const key = matchKey(r.company);
        const v = key && (byName.get(key.name) ?? []).some((c) => sameEmployer(key, c, r.appCity)) ? 1 : 0;
        if (v) matched++;
        if (r.appReg !== v) (v ? set1 : set0).push(r.id);
      }
      if (set1.length) await db.worldJob.updateMany({ where: { id: { in: set1 } }, data: { appReg: 1 } });
      if (set0.length) await db.worldJob.updateMany({ where: { id: { in: set0 } }, data: { appReg: 0 } });
      for (let i = 0; i < set1.length + set0.length; i += 1000) await writePostings([...set1, ...set0].slice(i, i + 1000));
      changed += set1.length + set0.length;
      after = rows[rows.length - 1].id;
    }
    console.log(`[${country}] registers ${byName.size} names · roles read ${read} · matched so far ${matched}`);
  }
  console.log(JSON.stringify({ read, matched, changed, seconds: Math.round((Date.now() - t) / 1000) }));
  await db.$disconnect();
}

void main();

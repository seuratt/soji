/**
 * APP-553 · Loads the downloaded registers (data/visa-sponsors/<country>/raw/) into CompanyVisaSponsor. Manual run only (no
 * cron). Refuses a non-local world database unless ALLOW_REMOTE=1 (on the server, with the owner's ok).
 *   npx tsx scripts/visa-sponsors/import.ts [uk|us|nl|ca ...]
 * Each register's rows are replaced for the periods in the files (upsert by register + name + period); older periods stay.
 * UK and NL dates come from the file name (…-2026-11-30.csv / …-2026-11-03.html); US: the fiscal year column; CA: the quarter.
 */
import { existsSync, readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { wdb } from "@/lib/world/db";
import { parseCaLmia, parseNlRegister, parseUkRegister, parseUsH1b, type SponsorRow } from "@/lib/visa-sponsors/registers";
import { readFirstSheet } from "@/lib/visa-sponsors/xlsx";

const url = process.env.WORLD_DATABASE_URL ?? "";
if (process.env.ALLOW_REMOTE !== "1" && !/@(127\.0\.0\.1|localhost)[:/]/.test(url)) throw new Error("Local world database only (ALLOW_REMOTE=1 on the server)");
const ROOT = path.resolve(import.meta.dirname, "../..");
const raw = (c: string) => path.join(ROOT, "data/visa-sponsors", c, "raw");
const files = (c: string, re: RegExp) => (existsSync(raw(c)) ? readdirSync(raw(c)).filter((f) => re.test(f)).map((f) => path.join(raw(c), f)) : []);
const dateIn = (f: string) => /(\d{4}-\d{2}-\d{2})/.exec(path.basename(f))?.[1] ?? new Date().toISOString().slice(0, 10);

const readers: Record<string, () => SponsorRow[]> = {
  uk: () => files("uk", /\.csv$/i).flatMap((f) => parseUkRegister(readFileSync(f, "utf8"), dateIn(f))),
  us: () => files("us", /\.csv$/i).flatMap((f) => parseUsH1b(readFileSync(f, "utf8"))),
  nl: () => files("nl", /\.html?$/i).flatMap((f) => parseNlRegister(readFileSync(f, "utf8"), dateIn(f))),
  ca: () => files("ca", /_pos_en\.xlsx$/i).flatMap((f) => parseCaLmia(readFirstSheet(readFileSync(f)), /(\d{4}q\d)/i.exec(f)![1].toUpperCase())),
};

const db = wdb();
async function main() {
for (const k of process.argv.slice(2).length ? process.argv.slice(2) : Object.keys(readers)) {
  const rows = readers[k]();
  console.log(`[${k}] ${rows.length} companies`);
  if (!rows.length) continue;
  // UK and NL list today's sponsors: rows of older files are revoked or gone (QA I9), so only the newest file stays active.
  const snapshot = rows[0].register === "uk_sponsors" || rows[0].register === "nl_ind";
  if (snapshot) await db.companyVisaSponsor.updateMany({ where: { register: rows[0].register }, data: { active: false } });
  const started = new Date();
  for (let i = 0; i < rows.length; i += 500) {
    const chunk = rows.slice(i, i + 500);
    await db.$transaction(chunk.map((r) => db.companyVisaSponsor.upsert({
      where: { register_nameNorm_period: { register: r.register, nameNorm: r.nameNorm, period: r.date } },
      create: { register: r.register, country: r.country, nameNorm: r.nameNorm, name: r.name, city: r.city?.slice(0, 120) ?? null, period: r.date, count: r.count, active: true },
      update: { name: r.name, city: r.city?.slice(0, 120) ?? null, count: r.count, active: true, loadedAt: new Date() },
    })));
  }
  // Rows of the same periods that this file no longer lists (renamed by a newer normalisation, or removed) stop counting.
  const periods = [...new Set(rows.map((r) => r.date))];
  const stale = await db.companyVisaSponsor.updateMany({ where: { register: rows[0].register, period: { in: periods }, loadedAt: { lt: started } }, data: { active: false } });
  if (stale.count) console.log(`[${k}] ${stale.count} older rows of the same periods set inactive`);
}
console.log("Next: npx tsx scripts/visa-sponsors/match.ts (sets WorldJob.appReg and the postings).");
await db.$disconnect();
}

void main();

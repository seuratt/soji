/**
 * APP-552 · how many open roles ask for applications by e-mail (extractApplyEmail), in the LOCAL databases only.
 *   npx tsx scripts/ux/apply-email-coverage.mts
 * Prints the share per source and a few examples (address + the sentence), for the ticket's coverage note.
 */
import path from "node:path";
import { gunzipSync } from "node:zlib";
import dotenv from "dotenv";
import prismaPkg from "@prisma/client";
import { PrismaClient as WorldClient } from "../../src/generated/prisma-world/index.js";
import { extractApplyEmail } from "../../src/lib/app/apply-flow";

dotenv.config({ path: path.join(process.cwd(), ".env"), quiet: true });
const local = (u?: string) => !!u && /@(localhost|127\.0\.0\.1)[:/]/.test(u);
if (!local(process.env.DATABASE_URL)) throw new Error("Refusing: DATABASE_URL is not local");
const db = new prismaPkg.PrismaClient();
const out: Record<string, { total: number; email: number; examples: string[] }> = {};
const add = (src: string, email: string | null) => {
  const o = (out[src] ??= { total: 0, email: 0, examples: [] });
  o.total++;
  if (email) {
    o.email++;
    if (o.examples.length < 5) o.examples.push(email);
  }
};
const jobs = await db.job.findMany({ where: { active: true }, select: { referralUrl: true, translations: { where: { locale: "en" }, select: { description: true } } } });
for (const j of jobs) add("soji", extractApplyEmail(j.translations[0]?.description ?? "", j.referralUrl));
const tech = await db.techJob.findMany({ where: { closedAt: null }, select: { description: true, url: true, applyUrl: true } });
for (const t of tech) add("tech", extractApplyEmail(t.description, t.applyUrl || t.url));
if (local(process.env.WORLD_DATABASE_URL)) {
  const w = new WorldClient();
  const roles = await w.worldJob.findMany({ where: { closedAt: null, workMode: { not: "remote" } }, select: { descZ: true, url: true, applyUrl: true } });
  for (const r of roles) add("world", extractApplyEmail(r.descZ ? gunzipSync(Buffer.from(r.descZ)).toString("utf8") : "", r.applyUrl || r.url));
  await w.$disconnect();
}
await db.$disconnect();
let total = 0, email = 0;
for (const [k, v] of Object.entries(out)) {
  total += v.total;
  email += v.email;
  console.log(`${k}: ${v.email}/${v.total} (${((100 * v.email) / Math.max(1, v.total)).toFixed(2)}%) ${v.examples.join(", ")}`);
}
console.log(`all: ${email}/${total} (${((100 * email) / Math.max(1, total)).toFixed(2)}%)`);

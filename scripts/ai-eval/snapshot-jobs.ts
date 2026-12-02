/**
 * APP-560 · snapshot of the real roles the fixtures point at, read from the LOCAL database only, so eval runs are
 * reproducible and need no database. Job ads are public; nothing about any person is read.
 *   npx tsx scripts/ai-eval/snapshot-jobs.ts   → scripts/ai-eval/jobs.snapshot.json
 */
import { writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import dotenv from "dotenv";
import prismaPkg from "@prisma/client";
import { FIXTURES, OWNER_SLOT } from "./fixtures";

const here = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.join(here, "../../.env"), quiet: true });
if (!/@(localhost|127\.0\.0\.1)[:/]/.test(process.env.DATABASE_URL ?? "")) throw new Error("Local database only (DATABASE_URL must be localhost).");

const MAX = 12_000; // the server sends at most this much of an ad (job-prep service JOB_TEXT_MAX)
const plain = (html: string) =>
  html.replace(/<\/(p|li|h\d|div)>/gi, "\n").replace(/<br\s*\/?>/gi, "\n").replace(/<li[^>]*>/gi, "- ").replace(/<[^>]+>/g, "").replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/\n{3,}/g, "\n\n").trim();

async function main() {
  const p = new prismaPkg.PrismaClient();
  const refs = [...new Set([...FIXTURES.flatMap((f) => f.jobs), ...OWNER_SLOT.jobs])];
  const out: Record<string, { title: string; company: string; text: string }> = {};
  for (const ref of refs) {
    if (ref.startsWith("tech:")) {
      const t = await p.techJob.findFirst({ where: { slug: ref.slice(5) }, select: { title: true, company: true, location: true, description: true } });
      if (t) out[ref] = { title: t.title, company: t.company, text: `${t.title} · ${t.company} · ${t.location}\n\n${plain(t.description ?? "")}`.slice(0, MAX) };
    } else {
      const j = await p.job.findFirst({ where: { slug: ref }, select: { company: true, location: true, translations: { where: { locale: "en" }, select: { title: true, description: true } } } });
      const tr = j?.translations[0];
      if (j && tr) out[ref] = { title: tr.title, company: j.company, text: `${tr.title} · ${j.company} · ${j.location}\n\n${tr.description ?? ""}`.slice(0, MAX) };
    }
    if (!out[ref]) console.warn(`missing in the local database: ${ref}`);
  }
  writeFileSync(path.join(here, "jobs.snapshot.json"), JSON.stringify(out, null, 1));
  console.log(`${Object.keys(out).length}/${refs.length} roles saved to scripts/ai-eval/jobs.snapshot.json`);
  await p.$disconnect();
}
void main();

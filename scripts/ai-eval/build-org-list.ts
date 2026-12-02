/**
 * APP-556 round 4 · the known-employer list for the AI fact checks: company names from our own LOCAL job database (top N
 * by how many roles they post), plus a curated list of big tech/consulting names. Written to data/orgs/known-orgs.json
 * (shipped with the build). Company names are public; nothing about any person is read.
 *   npx tsx scripts/ai-eval/build-org-list.ts [--top 3000]
 */
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import dotenv from "dotenv";
import prismaPkg from "@prisma/client";
import { escoLoaded, escoVocabulary, foldText, FUNCTION_WORDS, NEUTRAL_WORDS } from "../../src/lib/app/cv-ai/create-facts";

const here = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.join(here, "../../.env"), quiet: true });
if (!/@(localhost|127\.0\.0\.1)[:/]/.test(process.env.DATABASE_URL ?? "")) throw new Error("Local database only (DATABASE_URL must be localhost).");

async function main() {
  const top = Number(process.argv[process.argv.indexOf("--top") + 1]) || 20000;
  const p = new prismaPkg.PrismaClient();
  const count = new Map<string, number>();
  const add = (name: string | null | undefined, n: number) => {
    const c = (name ?? "").replace(/\s+/g, " ").trim();
    if (c.length >= 2 && c.length <= 60) count.set(c, (count.get(c) ?? 0) + n);
  };
  for (const r of await p.job.groupBy({ by: ["company"], _count: { _all: true } })) add(r.company, r._count._all);
  for (const r of await p.techJob.groupBy({ by: ["company"], _count: { _all: true } })) add(r.company, r._count._all);
  if (!escoLoaded()) throw new Error("ESCO data missing: cannot filter dictionary words (data/esco-derived/esco.json.gz).");
  // R5-I1 (3): one-word names that are ordinary words ("Toast", "Linear", "Cursor", "Render") are left out.
  // Plus the machine's own word list when there is one (macOS/Linux /usr/share/dict/words; local, nothing downloaded).
  const dict = existsSync("/usr/share/dict/words") ? new Set(readFileSync("/usr/share/dict/words", "utf8").split("\n").map((w) => w.trim().toLowerCase())) : new Set<string>();
  const ordinary = (n: string) => {
    const f = foldText(n).trim();
    return !f.includes(" ") && (escoVocabulary().has(f) || FUNCTION_WORDS.has(f) || NEUTRAL_WORDS.has(f) || dict.has(f) || f.length <= 2);
  };
  const ranked = [...count].sort((a, b) => b[1] - a[1]).slice(0, top).map(([n]) => n);
  const names = ranked.filter((n) => !ordinary(n));
  console.log(`${ranked.length - names.length} one-word dictionary names left out`);
  writeFileSync(path.join(here, "../../data/orgs/known-orgs.json"), JSON.stringify({ source: "local job DB, top by roles", generatedAt: new Date().toISOString().slice(0, 10), names }, null, 0));
  console.log(`${names.length} organisation names written to data/orgs/known-orgs.json`);
  await p.$disconnect();
}
void main();

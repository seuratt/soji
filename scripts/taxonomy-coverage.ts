// Usage: npx tsx scripts/taxonomy-coverage.ts [titles.json]
// Reads a list of {title} (default: live publish API) and prints category coverage.
import { readFileSync } from "node:fs";
import { JOB_CATEGORIES, classifyTitle } from "../src/lib/job-taxonomy";

async function load(): Promise<string[]> {
  const file = process.argv[2];
  if (file) return JSON.parse(readFileSync(file, "utf8")).jobs.map((j: { title: string }) => j.title);
  const key = process.env.PUBLISH_API_KEY;
  const res = await fetch("https://hiring.sojistudio.com/api/publish/jobs", {
    headers: { Authorization: `Bearer ${key}` },
  });
  return (await res.json()).jobs.map((j: { title: string }) => j.title);
}

load().then((titles) => {
  const counts = new Map<string, number>();
  const none: string[] = [];
  for (const t of titles) {
    const cats = classifyTitle(t);
    if (!cats.length) none.push(t);
    cats.forEach((c) => counts.set(c.slug, (counts.get(c.slug) ?? 0) + 1));
  }
  for (const c of JOB_CATEGORIES) console.log(String(counts.get(c.slug) ?? 0).padStart(4), c.slug);
  console.log(`\nuncategorised: ${none.length}/${titles.length}`);
  console.log(none.join("\n"));
});

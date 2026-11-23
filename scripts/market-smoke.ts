/**
 * Live smoke test of Market Match against the real sources (no database, no AI).
 * Run: npx tsx scripts/market-smoke.ts
 * It sends a few hundred requests, at most one per second per host, so the pool build takes a couple of minutes.
 */
import { parsePrefs, type CvPrefs } from "../src/lib/cv/prefs";
import { buildMarketPool, verifyTopDetailed } from "../src/lib/cv/market/pool";

const prefs = parsePrefs({
  goal: "both",
  roleTypes: ["design", "rlhf"],
  countries: ["PT"],
  languages: ["en", "pt"],
  englishLevel: "fluent",
}) as CvPrefs;

const profileText = `Pedro Serra
Product Designer · Design Lead · Product Manager — UX/UI, Product Management, Design Systems & AI-Augmented Workflows
me@example.com | Portfolio: example.framer.website
Product Designer, Design Lead and Product Manager with 4+ years designing, leading and shipping digital products across government, enterprise and consumer sectors. Hands-on Figma, React, usability testing, design systems, AI-assisted prototyping.
AI Training & Evaluation Expert — Product Design / UX-UI — Mercor April 2026 – Present
Product Designer, Design Lead & Product Manager — Wrightia February 2024 – Present
Founder & Design Engineer — Sojistudio (Freelance) April 2024 – Present
Product Designer & Power Platform Developer — QSR July 2023 – January 2024
Product & Brand Designer — Inspirart April 2022 – June 2023
• Developed visual identities, catalogues, and graphic materials for brands across healthcare, automotive, social, and retail sectors.`;

async function main() {
  const t0 = Date.now();
  const pool = await buildMarketPool({ prefs, targetField: "creative_media", profileText });
  console.log(`Pool built in ${((Date.now() - t0) / 1000).toFixed(1)}s\n`);
  console.table(pool.perSource.map((s) => ({ source: s.source, fetched: s.fetched, "eligible for PT": s.eligible, kept: s.kept, ms: s.ms, error: s.error ?? "" })));

  console.log(`\nCandidates: ${pool.candidates.length}`);
  for (const c of pool.candidates) console.log(`  ${String(c.score).padStart(3)}  ${c.job.source.padEnd(10)} ${c.job.company} - ${c.job.title} [${Array.isArray(c.job.countries) ? c.job.countries.slice(0, 4).join("/") : "worldwide"}]`);

  const t1 = Date.now();
  const res = await verifyTopDetailed(pool.candidates, { max: 15, concurrency: 4 });
  console.log(`\nChecked ${res.checked} candidates in ${((Date.now() - t1) / 1000).toFixed(1)}s: ${res.verified.length} verified. Failures: ${JSON.stringify(res.failed)}`);
  console.log(`\nVerified titles (${res.verified.length}):`);
  for (const v of res.verified) console.log(`  ${v.job.title} @ ${v.job.company} [${v.job.source}]\n    ${v.job.applyUrl ?? v.job.url}  (${v.job.attribution.name}, verified ${v.verifiedAt})`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});

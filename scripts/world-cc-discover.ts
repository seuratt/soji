/**
 * Finds company job boards through the Common Crawl URL index (index.commoncrawl.org, free, no key), for the ATS our own
 * readers handle (scripts/world-ats-run.ts). Plan PLANO_5M_VAGAS §8: the index holds 10–58% more companies than the public
 * lists. Writes one board id per line to $WORLD_TENANTS_DIR/<ats>.txt (default /opt/soji-world/tenants), merged with what is
 * already there; the runner adds those boards to its lists. Run monthly on the world VPS (one crawl a month):
 *   npx tsx scripts/world-cc-discover.ts [ats...] [--crawl CC-MAIN-2026-47] [--max-pages N]
 * Pace: one index request at a time, 2 s apart; 503/429 → wait 30 s, then 60 s, 120 s (the index is shared and slow).
 */
import { mkdirSync, readFileSync, writeFileSync, existsSync } from "node:fs";
import { extractTenant, CC_PATTERNS, type CcAts } from "@/lib/world/cc-discover";

const UA = "SOJI-Studio-Jobs/1.0 (+https://hiring.sojistudio.com; contact info@sojistudio.com)";
const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));
const arg = (name: string) => { const i = process.argv.indexOf(name); return i > 0 ? process.argv[i + 1] : undefined; };

async function get(url: string): Promise<string> {
  for (const wait of [0, 30_000, 60_000, 120_000]) {
    if (wait) await sleep(wait);
    try {
      const res = await fetch(url, { headers: { "User-Agent": UA }, signal: AbortSignal.timeout(180_000) });
      if (res.status === 404) return "";
      if (res.ok) return await res.text();
      if (res.status !== 503 && res.status !== 429 && res.status < 500) throw new Error(`HTTP ${res.status}`);
    } catch (e) {
      if (wait === 120_000) throw e;
    }
  }
  return "";
}

async function latestCrawl(): Promise<string> {
  const list = JSON.parse(await get("https://index.commoncrawl.org/collinfo.json")) as { id: string }[];
  return list[0].id;
}

async function main() {
  const dir = process.env.WORLD_TENANTS_DIR ?? "/opt/soji-world/tenants";
  mkdirSync(dir, { recursive: true });
  const crawl = arg("--crawl") ?? (await latestCrawl());
  const maxPages = Number(arg("--max-pages")) || 1000;
  const wanted = process.argv.slice(2).filter((a, i, all) => !a.startsWith("--") && !all[i - 1]?.startsWith("--"));
  const atsList = (wanted.length ? wanted : Object.keys(CC_PATTERNS)) as CcAts[];
  console.log(`[cc] crawl ${crawl}: ${atsList.join(", ")}`);
  for (const ats of atsList) {
    const file = `${dir}/${ats}.txt`;
    const before = new Set(existsSync(file) ? readFileSync(file, "utf8").split(/\s+/).filter(Boolean) : []);
    const found = new Set<string>();
    for (const pattern of CC_PATTERNS[ats]) {
      const base = `https://index.commoncrawl.org/${crawl}-index?url=${encodeURIComponent(pattern)}&output=json&fl=url&filter=status:200`;
      let pages = 1;
      try { pages = Number(JSON.parse(await get(`${base}&showNumPages=true`)).pages) || 1; } catch { pages = 1; }
      for (let p = 0; p < Math.min(pages, maxPages); p++) {
        await sleep(2000);
        let body = "";
        try { body = await get(`${base}&page=${p}`); } catch (e) { console.log(`[cc] ${ats} ${pattern} page ${p} failed`, e instanceof Error ? e.message : e); continue; }
        for (const line of body.split("\n")) {
          if (!line) continue;
          try {
            const t = extractTenant(ats, (JSON.parse(line) as { url: string }).url);
            if (t) found.add(t);
          } catch { /* skip a bad line */ }
        }
      }
      console.log(`[cc] ${ats} ${pattern}: ${pages} pages, ${found.size} boards so far`);
    }
    const added = [...found].filter((t) => !before.has(t));
    writeFileSync(file, [...new Set([...before, ...found])].sort().join("\n") + "\n");
    console.log(`[cc] ${ats} done: ${found.size} found, ${added.length} new to the file`);
  }
}

if (process.argv[1]?.endsWith("world-cc-discover.ts")) main().catch((e) => { console.error(e); process.exit(1); });

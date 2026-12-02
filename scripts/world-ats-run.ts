/**
 * Own readers of the employers' public job boards for Worldwide Jobs, run on the world VPS (plan PLANO_5M_VAGAS step 3,
 * Pedro 2026-11-30). For each ATS it reads every known company board, stores every role (D2: every work mode, no
 * "qualified" filter) through syncWorldBoard, and closes roles missing from 2 successful reads of their board.
 *
 * Company lists: the MIT-licensed kalil0321/ats-scrapers (ats-companies/<ats>.csv) and Riley-Dorrington/job-board-aggregator
 * (data/<ats>_companies.json), plus any extra file given with --extra. Boards already read by the Tech & Startups cron on the
 * shared host are skipped, so no board is read twice a day.
 *
 * Pace: fetchText keeps a gap per host (--gap ms, default 500 = 2 requests/s per API host). A 429 pauses that ATS for 15 min
 * and the board is tried again once; after 3 pauses the ATS stops for this run. Usage on the VPS:
 *   WORLD_DATABASE_URL=... WORLD_DB_LIMIT_GB=150 APP_DB=mysql npx tsx scripts/world-ats-run.ts greenhouse lever ashby [--gap 500] [--limit N]
 */
import { existsSync, readFileSync } from "node:fs";
import { configureHttp, fetchText } from "@/lib/cv/market/http";
import { TECH_SOURCES } from "@/lib/tech-jobs/crawl";
import type { Load } from "@/lib/tech-jobs/sources/extra";
import { syncWorldBoard } from "@/lib/world/store";
import { WORLD_READERS } from "@/lib/world/ats-readers";
import { DETAIL_READERS, type Ctx, type DetailRead } from "@/lib/world/ats-readers-detail";
import { KALIL, RILEY, RUN_ATS, boardList, namesFromCsv, slugsFromCsv, slugsFromJson, worldInputs, type Ats } from "@/lib/world/ats-runner";
import { wdb } from "@/lib/world/db";

class RateLimited extends Error {}
class Gone extends Error {}

const load: Load = async (url, as = "json") => {
  const res = await fetchText(url, { timeoutMs: 25_000 });
  if (res.status === 429) throw new RateLimited(url);
  if (res.status === 404 || res.status === 410) throw new Gone(url);
  if (res.status !== 200) throw new Error(`HTTP ${res.status}`);
  return as === "text" ? res.text : (JSON.parse(res.text) as unknown);
};

const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));
const arg = (name: string) => { const i = process.argv.indexOf(name); return i > 0 ? process.argv[i + 1] : undefined; };

async function fetchList(url: string): Promise<string> {
  const res = await fetch(url, { signal: AbortSignal.timeout(60_000) });
  return res.ok ? res.text() : "";
}

async function runAts(ats: Ats, limit: number) {
  const tech = TECH_SOURCES.find((s) => s.id === ats);
  const simple = ats in WORLD_READERS ? WORLD_READERS[ats as keyof typeof WORLD_READERS] : tech?.read;
  const detailed = ats in DETAIL_READERS ? DETAIL_READERS[ats as keyof typeof DETAIL_READERS] : undefined;
  if (!simple && !detailed) throw new Error(`no reader for ${ats}`);
  const [csv, json] = await Promise.all([fetchList(KALIL(ats)), fetchList(RILEY(ats))]);
  let riley: unknown = [];
  try { riley = json ? JSON.parse(json) : []; } catch { riley = []; }
  const names = namesFromCsv(csv);
  // Boards found by the Common Crawl discovery (scripts/world-cc-discover.ts), one id per line.
  const ccFile = `${process.env.WORLD_TENANTS_DIR ?? "/opt/soji-world/tenants"}/${ats}.txt`;
  const discovered = existsSync(ccFile) ? readFileSync(ccFile, "utf8").split(/\s+/).filter(Boolean) : [];
  const extraFile = arg("--extra");
  const extra = extraFile ? readFileSync(extraFile, "utf8").split(/\s+/).filter(Boolean) : [];
  const boards = boardList(ats, [slugsFromCsv(csv), slugsFromJson(riley), discovered, extra], tech?.boards ?? []).slice(0, limit);
  const detailCap = Number(arg("--detail-cap")) || 300;
  const readBoard = async (board: string): Promise<DetailRead> => {
    if (!detailed) return { ...(await simple!(board, load)), seen: [] };
    const known = new Set((await wdb().worldJob.findMany({ where: { board: `${ats}:${board}`, closedAt: null }, select: { externalId: true } })).map((r) => r.externalId));
    const ctx: Ctx = { known, name: names.get(board.toLowerCase()), detailCap };
    return (detailed as (b: string, l: Load, c: Ctx) => Promise<DetailRead>)(board, load, ctx);
  };
  const t = { boards: boards.length, ok: 0, gone: 0, failed: 0, roles: 0, added: 0, taken: 0, updated: 0, same: 0, duplicates: 0, closed: 0, full: 0, pauses: 0 };
  const t0 = Date.now();
  console.log(`[ats] ${ats} start: ${boards.length} boards`);
  for (let i = 0; i < boards.length; i++) {
    const board = boards[i];
    const now = new Date();
    let tries = 0;
    for (;;) {
      try {
        const read = await readBoard(board);
        const items = worldInputs(ats, board, read);
        const r = await syncWorldBoard(`${ats}:${board}`, items, now, read.seen);
        t.ok++; t.roles += items.length + read.seen.length; t.added += r.added; t.taken += r.taken ?? 0; t.updated += r.updated; t.same += r.same;
        t.duplicates += r.duplicates; t.closed += r.closed; t.full += r.full;
        break;
      } catch (e) {
        if (e instanceof RateLimited && tries === 0 && t.pauses < 3) {
          t.pauses++; tries++;
          console.log(`[ats] ${ats} 429 at board ${i}, pausing 15 min`);
          await sleep(15 * 60_000);
          continue;
        }
        if (e instanceof RateLimited) { console.log(`[ats] ${ats} stopping: rate limited again`); console.log(`[ats] ${ats} partial`, JSON.stringify(t)); return t; }
        if (e instanceof Gone) t.gone++; else t.failed++;
        break;
      }
    }
    if ((i + 1) % 250 === 0) console.log(`[ats] ${ats} ${i + 1}/${boards.length} ${Math.round((Date.now() - t0) / 1000)} s`, JSON.stringify(t));
  }
  console.log(`[ats] ${ats} done in ${Math.round((Date.now() - t0) / 1000)} s`, JSON.stringify(t));
  return t;
}

async function main() {
  const list = process.argv.slice(2).filter((a, i, all) => !a.startsWith("--") && !all[i - 1]?.startsWith("--")) as Ats[];
  const atsList = (list.length ? list : [...RUN_ATS]).filter((a): a is Ats => (RUN_ATS as readonly string[]).includes(a));
  configureHttp({ minGapMs: Number(arg("--gap")) || 500 });
  const limit = Number(arg("--limit")) || Infinity;
  // Each ATS is its own API host, so they run side by side; the per-host gap keeps each one polite.
  await Promise.all(atsList.map((a) => runAts(a, limit)));
  await wdb().$disconnect();
}

if (process.argv[1]?.endsWith("world-ats-run.ts")) main().catch((e) => { console.error(e); process.exit(1); });

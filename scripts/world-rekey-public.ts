/**
 * Optional and NOT PLANNED (Pedro 2026-12-05: the transition simply runs until WORLD_DEDUP_TRANSITION_END, 2027-02-01):
 * rewrites the dedupe key of open public-service rows to the public key (QA B round 4). Not needed for correctness while the
 * key transition is on (store.ts dedupTwinKeys checks both keys); running it would only let the transition end sooner.
 * DO NOT RUN without Pedro's approval: see docs/RUNBOOK_WORLD_GEO_BACKFILL.md. Undo: world-backfill-undo.ts rekey-public.
 *
 *   npx tsx scripts/world-rekey-public.ts [--apply] [--batch 1000] [--sleep 1000] [--max-batches N] [--any-time]
 *
 * Safe by default: dry run unless --apply; primary-key batches (`id > cursor ORDER BY id LIMIT n`), a pause between batches,
 * every statement capped at 5 s; only 02:00–05:00 UTC (never 21:45–23:30) unless --any-time; stops at 05:00 UTC or when the
 * load average passes 4; resumable (logs/world-rekey-public[.dry].state.json); old keys appended to
 * logs/world-rekey-public.undo.jsonl. Only `dedupKey` of open rows changes (closed rows are skipped, QA B round 5);
 * nothing is closed or deleted.
 */
import { appendFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { loadavg } from "node:os";
import { PUBLIC_SOURCES, dedupKeyOf, publicDedupKeyOf, publicRegionOf, publicTownOf } from "@/lib/world/store";
import { capped, inWindow } from "./world-backfill-geo";

export type RekeyRow = { id: string; source: string; company: string; title: string; location: string; workMode: string; dedupKey: string; closedAt?: Date | string | null };

/** The key the loader would write for this row now, or null when the stored key is already that, the row is closed, or it is not a public source. */
export function planRekey(r: RekeyRow): string | null {
  if (r.closedAt || !PUBLIC_SOURCES.has(r.source.toLowerCase())) return null;
  const pub = publicRegionOf(r.location);
  const town = publicTownOf(r.location);
  const wm = r.workMode as Parameters<typeof dedupKeyOf>[3];
  const key = pub.country && town ? publicDedupKeyOf(r.company, r.title, pub.country, pub.region, wm, town) : dedupKeyOf(r.company, r.title, r.location, wm);
  return key === r.dedupKey ? null : key;
}

type Db = {
  $executeRawUnsafe(q: string, ...v: unknown[]): Promise<number>;
  $queryRawUnsafe<T = unknown>(q: string, ...v: unknown[]): Promise<T>;
  $disconnect(): Promise<void>;
};
const arg = (name: string, def: string) => {
  const i = process.argv.indexOf(name);
  return i > 0 && process.argv[i + 1] ? process.argv[i + 1] : def;
};

async function main() {
  const apply = process.argv.includes("--apply");
  const anyTime = process.argv.includes("--any-time");
  const batch = Math.min(Number(arg("--batch", "1000")) || 1000, 2000);
  const pause = Math.max(Number(arg("--sleep", "1000")) || 1000, 200);
  const maxBatches = Number(arg("--max-batches", "0")) || Infinity;
  if (!inWindow(new Date(), anyTime)) throw new Error("outside the 02:00–05:00 UTC window (or inside 21:45–23:30); pass --any-time only with Pedro's approval");
  mkdirSync("logs", { recursive: true });
  const stateFile = `logs/world-rekey-public${apply ? "" : ".dry"}.state.json`;
  const undoFile = "logs/world-rekey-public.undo.jsonl";
  let lastId: string = existsSync(stateFile) ? JSON.parse(readFileSync(stateFile, "utf8")).lastId : "";
  const { wdb } = await import("@/lib/world/db");
  const db = wdb() as unknown as Db;
  const sources = [...PUBLIC_SOURCES];
  const totals = { read: 0, change: 0, written: 0, batches: 0 };
  const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
  for (;;) {
    if (totals.batches >= maxBatches) break;
    if (!inWindow(new Date(), anyTime)) { console.log("[rekey] window closed, stopping (resume later)"); break; }
    if (loadavg()[0] > 4) { console.log(`[rekey] load ${loadavg()[0].toFixed(1)} > 4, stopping (resume later)`); break; }
    const rows = await db.$queryRawUnsafe<RekeyRow[]>(
      capped(`SELECT \`id\`, \`source\`, \`company\`, \`title\`, \`location\`, \`workMode\`, \`dedupKey\`, \`closedAt\` FROM \`WorldJob\` WHERE \`id\` > ? ORDER BY \`id\` LIMIT ?`),
      lastId, batch,
    );
    if (!rows.length) break;
    lastId = rows[rows.length - 1].id;
    totals.read += rows.length;
    totals.batches++;
    const plan = rows.filter((r) => sources.includes(r.source)).map((r) => ({ r, key: planRekey(r) })).filter((x): x is { r: RekeyRow; key: string } => !!x.key);
    totals.change += plan.length;
    if (apply) {
      for (const { r, key } of plan) {
        appendFileSync(undoFile, JSON.stringify({ id: r.id, from: r.dedupKey, to: key }) + "\n");
        totals.written += await db.$executeRawUnsafe(capped("UPDATE `WorldJob` SET `dedupKey` = ? WHERE `id` = ? AND `dedupKey` = ? AND `closedAt` IS NULL"), key, r.id, r.dedupKey);
      }
    }
    writeFileSync(stateFile, JSON.stringify({ lastId }));
    if (totals.batches % 20 === 0) console.log(`[rekey] ${JSON.stringify(totals)}`);
    if (rows.length < batch) break;
    await sleep(pause);
  }
  console.log(`[rekey] ${apply ? "APPLIED" : "DRY RUN (nothing written)"} ${JSON.stringify(totals)}`);
  await db.$disconnect();
}

if (process.argv[1]?.endsWith("world-rekey-public.ts")) main().catch((e) => { console.error(e instanceof Error ? e.message : e); process.exit(1); });

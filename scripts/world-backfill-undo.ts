/**
 * Reverses scripts/world-backfill-geo.ts from its undo log. DO NOT RUN without Pedro's approval (docs/RUNBOOK_WORLD_GEO_BACKFILL.md).
 *
 *   npx tsx scripts/world-backfill-undo.ts geo       [--apply] [--batch 500] [--sleep 1000] [--any-time]
 *   npx tsx scripts/world-backfill-undo.ts eures-de  [--apply] [--batch 500] [--sleep 1000] [--any-time]
 *
 * Dry run unless --apply (prints how many rows each step would restore). geo: puts back the old country/countries/regions of
 * each logged row, only where the row still holds the value the backfill wrote (a later load's change is not overwritten).
 * eures-de: reopens the logged EURES rows (closedAt NULL, missCount 0). Same window, pause and 5 s statement cap as the backfill.
 */
import { existsSync, readFileSync } from "node:fs";
import { capped, inWindow, type GeoFix } from "./world-backfill-geo";

type Stmt = { sql: string; args: unknown[] };

/** The statements that undo one log (pure: tested without a server). */
export function undoStatements(mode: "geo" | "eures-de", lines: string[], batch = 500): Stmt[] {
  const rows = lines.map((l) => l.trim()).filter(Boolean).map((l) => JSON.parse(l) as GeoFix & { closed?: string });
  if (mode === "eures-de") {
    const ids = [...new Set(rows.map((r) => r.id))];
    const out: Stmt[] = [];
    for (let i = 0; i < ids.length; i += batch) {
      const part = ids.slice(i, i + batch);
      out.push({ sql: capped(`UPDATE \`WorldJob\` SET \`closedAt\` = NULL, \`missCount\` = 0 WHERE \`source\` = 'eures' AND \`id\` IN (${part.map(() => "?").join(",")})`), args: part });
    }
    return out;
  }
  // A row logged twice (a rerun) goes back to its first, original value.
  const first = new Map<string, GeoFix>();
  for (const r of rows) if (!first.has(r.id)) first.set(r.id, r);
  const groups = new Map<string, GeoFix[]>();
  for (const f of first.values()) {
    const k = JSON.stringify([f.from, f.to.country]);
    groups.set(k, [...(groups.get(k) ?? []), f]);
  }
  const out: Stmt[] = [];
  for (const list of groups.values()) {
    const { from, to } = list[0];
    for (let i = 0; i < list.length; i += batch) {
      const part = list.slice(i, i + batch).map((f) => f.id);
      out.push({
        sql: capped(`UPDATE \`WorldJob\` SET \`country\` = ?, \`countries\` = ?, \`regions\` = ? WHERE \`country\` = ? AND \`id\` IN (${part.map(() => "?").join(",")})`),
        args: [from.country, JSON.stringify(from.countries), from.regions, to.country, ...part],
      });
    }
  }
  return out;
}

/** Distinct rows a log would restore (a row logged twice by a rerun counts once). */
export function undoRowCount(lines: string[]): number {
  return new Set(lines.map((l) => l.trim()).filter(Boolean).map((l) => (JSON.parse(l) as { id: string }).id)).size;
}

function arg(name: string, def: string): string {
  const i = process.argv.indexOf(name);
  return i > 0 && process.argv[i + 1] ? process.argv[i + 1] : def;
}

async function main() {
  const mode = process.argv[2];
  if (mode !== "geo" && mode !== "eures-de") throw new Error("usage: world-backfill-undo.ts geo|eures-de [--apply]");
  const apply = process.argv.includes("--apply");
  if (!inWindow(new Date(), process.argv.includes("--any-time"))) throw new Error("outside the 02:00–05:00 UTC window");
  const file = `logs/world-backfill-${mode}.undo.jsonl`;
  if (!existsSync(file)) throw new Error(`no undo log at ${file}`);
  const stmts = undoStatements(mode, readFileSync(file, "utf8").split("\n"), Math.min(Number(arg("--batch", "500")) || 500, 1000));
  const pause = Math.max(Number(arg("--sleep", "1000")) || 1000, 200);
  console.log(`[undo] ${mode}: ${undoRowCount(readFileSync(file, "utf8").split("\n"))} rows to restore in ${stmts.length} statements`);
  if (!apply) return console.log("[undo] DRY RUN (nothing written); pass --apply");
  const { wdb } = await import("@/lib/world/db");
  const db = wdb() as unknown as { $executeRawUnsafe(q: string, ...v: unknown[]): Promise<number>; $disconnect(): Promise<void> };
  let done = 0;
  for (const s of stmts) {
    done += await db.$executeRawUnsafe(s.sql, ...s.args);
    await new Promise((r) => setTimeout(r, pause));
  }
  console.log(`[undo] restored ${done} rows`);
  await db.$disconnect();
}

if (process.argv[1]?.endsWith("world-backfill-undo.ts")) main().catch((e) => { console.error(e instanceof Error ? e.message : e); process.exit(1); });

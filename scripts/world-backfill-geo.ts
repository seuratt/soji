/**
 * Repairs stored Worldwide countries (AUDITORIA_LOCALIZACAO_WORLDWIDE_2026-12-05 P1) and closes the EURES copies of German
 * roles (P2.3). DO NOT RUN without Pedro's approval: see docs/RUNBOOK_WORLD_GEO_BACKFILL.md for the exact commands.
 *
 *   npx tsx scripts/world-backfill-geo.ts geo       [--apply] [--codes VA,NC] [--batch 500] [--sleep 1000] [--max-batches N] [--any-time]
 *   npx tsx scripts/world-backfill-geo.ts eures-de  [--apply] [--batch 1000] [--sleep 1000] [--max-batches N] [--any-time]
 *
 * Safe by default:
 *  - dry run unless --apply: prints what would change, writes nothing;
 *  - only rows whose stored country is in the suspicious list (geo) or DE (eures-de), read through the (closedAt, country)
 *    index with an id cursor, `batch` rows at a time, a pause between batches, every statement capped at 5 s (SET STATEMENT);
 *  - refuses to start outside 02:00–05:00 UTC (and never 21:45–23:30, the nightly load) unless --any-time; stops by itself at
 *    05:00 UTC or when the load average passes 4;
 *  - resumable: progress in logs/world-backfill-<mode>.state.json; every change is appended (old and new values) to
 *    logs/world-backfill-<mode>.undo.jsonl so it can be reversed. EURES rows are closed (closedAt set), never deleted.
 */
import { appendFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { loadavg } from "node:os";
import { parseLocation } from "@/lib/geo/parse-location";
import { regionsOf } from "@/lib/tech-jobs/classify";
import { SUSPICIOUS_COUNTRIES } from "@/lib/geo/guard";
import { subdivisionCountries } from "@/lib/geo/subdivisions";

/** Stored codes to re-read (audit P1.2 list). CA and IN are big (mostly right) and come last. */
export const BACKFILL_CODES = "VA NC AZ MO KY MS VU PA LB GA MA TN AL CO AR AT IE GR BW SN TH SH SL ST GE LI CW VC CL MC CM HR MH MP CG TG MG BA PR RS PE YT NL CA IN".split(" ");

export type GeoRow = { id: string; location: string; country: string; countries: unknown; regions: string };
export type GeoFix = { id: string; from: { country: string; countries: string[]; regions: string }; to: { country: string; countries: string[]; regions: string } };

const asList = (raw: unknown): string[] => {
  const v = typeof raw === "string" ? (() => { try { return JSON.parse(raw); } catch { return []; } })() : raw;
  return Array.isArray(v) ? v.filter((c): c is string => typeof c === "string") : [];
};

/**
 * The repaired values of one row, or null when nothing changes (QA B 2026-12-05: precision first). A row changes only when
 *  - the new reading names a country or a state (confidence "explicit" or "subdivision"), or an unshared town when the stored
 *    code is a misreading of a code in the text; a guess or nothing never rewrites a row, and
 *  - the stored main country is not among the countries the text supports (so a right row, single or multi-location, is
 *    never touched: "Owendo, GA" stays Gabon, "Oceania Cruises" stays as stored).
 * The new list is the reading plus the stored codes it did not contradict (offices a line abbreviates).
 */
export function planGeoFix(row: GeoRow): GeoFix | null {
  const stored = asList(row.countries);
  if (stored.includes("worldwide")) return null;
  const p = parseLocation(row.location ?? "", { hint: row.country, hintTrust: "confirm" });
  if (p.countries === "worldwide" || !p.countries.length || !p.primary) return null;
  const read = p.countries;
  if (read.includes(row.country)) return null;
  // A town-only reading may still fix a row whose stored code came from misreading a code in the text ("Zwolle, NL" stored as
  // Canada through Newfoundland "NL"; "Phoenix, AZ" stored as Azerbaijan). Otherwise only a named country or state rewrites.
  const misreadCode = [...(row.location ?? "").matchAll(/\b[A-Z]{2}\b/g)].some(([t]) => t === row.country || subdivisionCountries(t).includes(row.country));
  if (p.confidence !== "explicit" && p.confidence !== "subdivision" && !(p.confidence === "city" && misreadCode)) return null;
  const keep = stored.filter((c) => c !== row.country && !SUSPICIOUS_COUNTRIES.has(c) && !read.includes(c));
  const countries = [...read, ...keep];
  return {
    id: row.id,
    from: { country: row.country, countries: stored, regions: row.regions },
    to: { country: p.primary, countries, regions: regionsOf(countries) },
  };
}

/** Dry-run report: changes grouped by "old → new" main country, with a few sample lines each, for a person to review. */
export type GeoReport = Record<string, { n: number; samples: string[] }>;
export function addToReport(report: GeoReport, fix: GeoFix, location: string) {
  const k = `${fix.from.country || "∅"}→${fix.to.country || "∅"}`;
  const e = (report[k] ??= { n: 0, samples: [] });
  e.n++;
  if (e.samples.length < 5) e.samples.push(location.slice(0, 160));
}

/** Every statement carries its own time cap (MariaDB), whatever pool connection runs it. */
export const capped = (sql: string) => `SET STATEMENT max_statement_time=5 FOR ${sql}`;

/** Allowed window: 02:00–05:00 UTC, never 21:45–23:30 (nightly load + snapshot). */
export function inWindow(d: Date, anyTime = false): boolean {
  const m = d.getUTCHours() * 60 + d.getUTCMinutes();
  if (m >= 21 * 60 + 45 && m < 23 * 60 + 30) return false;
  return anyTime || (m >= 2 * 60 && m < 5 * 60);
}

type Db = {
  $executeRawUnsafe(q: string, ...v: unknown[]): Promise<number>;
  $queryRawUnsafe<T = unknown>(q: string, ...v: unknown[]): Promise<T>;
  $disconnect(): Promise<void>;
};

function arg(name: string, def: string): string {
  const i = process.argv.indexOf(name);
  return i > 0 && process.argv[i + 1] ? process.argv[i + 1] : def;
}

async function main() {
  const mode = process.argv[2];
  if (mode !== "geo" && mode !== "eures-de") throw new Error("usage: world-backfill-geo.ts geo|eures-de [--apply] ...");
  const apply = process.argv.includes("--apply");
  const anyTime = process.argv.includes("--any-time");
  const batch = Math.min(Number(arg("--batch", mode === "geo" ? "500" : "1000")) || 500, 2000);
  const pause = Math.max(Number(arg("--sleep", "1000")) || 1000, 200);
  const maxBatches = Number(arg("--max-batches", "0")) || Infinity;
  const codes = mode === "geo" ? arg("--codes", BACKFILL_CODES.join(",")).split(",").map((c) => c.trim().toUpperCase()).filter(Boolean) : ["DE"];
  if (!inWindow(new Date(), anyTime)) throw new Error("outside the 02:00–05:00 UTC window (or inside 21:45–23:30); pass --any-time only with Pedro's approval");

  mkdirSync("logs", { recursive: true });
  // A dry run keeps its own cursor, so it never makes a later --apply skip rows.
  const stateFile = `logs/world-backfill-${mode}${apply ? "" : ".dry"}.state.json`;
  const undoFile = `logs/world-backfill-${mode}.undo.jsonl`;
  const state: { code: string; lastId: string } = existsSync(stateFile) ? JSON.parse(readFileSync(stateFile, "utf8")) : { code: codes[0], lastId: "" };
  const { wdb } = await import("@/lib/world/db");
  const db = wdb() as unknown as Db;
  const report: GeoReport = {};
  const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
  const totals = { read: 0, change: 0, written: 0, batches: 0 };
  const startAt = Math.max(0, codes.indexOf(state.code));

  outer: for (const code of codes.slice(startAt)) {
    let lastId = code === state.code ? state.lastId : "";
    for (;;) {
      if (totals.batches >= maxBatches) break outer;
      if (!inWindow(new Date(), anyTime)) { console.log("[backfill] window closed, stopping (resume later)"); break outer; }
      if (loadavg()[0] > 4) { console.log(`[backfill] load ${loadavg()[0].toFixed(1)} > 4, stopping (resume later)`); break outer; }
      const rows = await db.$queryRawUnsafe<(GeoRow & { source: string })[]>(
        capped("SELECT `id`, `location`, `country`, `countries`, `regions`, `source` FROM `WorldJob` FORCE INDEX (`WorldJob_closedAt_country_idx`) WHERE `closedAt` IS NULL AND `country` = ? AND `id` > ? ORDER BY `id` LIMIT ?"),
        code, lastId, batch,
      );
      if (!rows.length) break;
      lastId = rows[rows.length - 1].id;
      totals.read += rows.length;
      totals.batches++;
      if (mode === "geo") {
        const fixes = rows.map(planGeoFix).filter((f): f is GeoFix => !!f);
        totals.change += fixes.length;
        for (const f of fixes) addToReport(report, f, rows.find((r) => r.id === f.id)?.location ?? "");
        if (apply && fixes.length) {
          for (const f of fixes) appendFileSync(undoFile, JSON.stringify(f) + "\n");
          // Rows with the same new values go in one UPDATE.
          const groups = new Map<string, GeoFix[]>();
          for (const f of fixes) groups.set(JSON.stringify(f.to), [...(groups.get(JSON.stringify(f.to)) ?? []), f]);
          for (const [to, list] of groups) {
            const v = JSON.parse(to) as GeoFix["to"];
            totals.written += await db.$executeRawUnsafe(
              capped(`UPDATE \`WorldJob\` SET \`country\` = ?, \`countries\` = ?, \`regions\` = ? WHERE \`closedAt\` IS NULL AND \`id\` IN (${list.map(() => "?").join(",")})`),
              v.country, JSON.stringify(v.countries), v.regions, ...list.map((f) => f.id),
            );
          }
        }
      } else {
        const eures = rows.filter((r) => r.source === "eures");
        totals.change += eures.length;
        if (apply && eures.length) {
          for (const r of eures) appendFileSync(undoFile, JSON.stringify({ id: r.id, closed: new Date().toISOString() }) + "\n");
          totals.written += await db.$executeRawUnsafe(
            capped(`UPDATE \`WorldJob\` SET \`closedAt\` = NOW(3), \`missCount\` = 9 WHERE \`closedAt\` IS NULL AND \`source\` = 'eures' AND \`id\` IN (${eures.map(() => "?").join(",")})`),
            ...eures.map((r) => r.id),
          );
        }
      }
      writeFileSync(stateFile, JSON.stringify({ code, lastId }));
      if (totals.batches % 20 === 0) console.log(`[backfill] ${mode} ${code} ${JSON.stringify(totals)}`);
      if (rows.length < batch) break;
      await sleep(pause);
    }
  }
  console.log(`[backfill] ${apply ? "APPLIED" : "DRY RUN (nothing written)"} ${mode} ${JSON.stringify(totals)}`);
  if (mode === "geo") {
    // Grouped "old → new" with samples, on screen and in logs/, for review before any --apply.
    const sorted = Object.entries(report).sort((a, b) => b[1].n - a[1].n);
    for (const [k, v] of sorted) console.log(`  ${k}  ${v.n}\n    ${v.samples.join("\n    ")}`);
    writeFileSync(`logs/world-backfill-geo${apply ? "" : ".dry"}.report.json`, JSON.stringify(Object.fromEntries(sorted), null, 1));
  }
  await db.$disconnect();
}

if (process.argv[1]?.endsWith("world-backfill-geo.ts")) main().catch((e) => { console.error(e instanceof Error ? e.message : e); process.exit(1); });

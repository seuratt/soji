/**
 * Loads one Stapply source (storage.stapply.ai/jobs/v1, CC0 1.0 public-domain dataset) into the world store.
 * Runs on the world VPS, never on the shared hosting. Input: a JSONL file exported from the source's parquet by DuckDB
 * (ops/world-vps/stapply-export.sh), one role per line with the Stapply columns. Usage:
 *   WORLD_DATABASE_URL=... APP_DB=mysql npx tsx scripts/world-stapply-load.ts <source> <file.jsonl> [--concurrency 8]
 *
 * Every role goes through storeWorldRole, so a role already stored from our own readers (Greenhouse, Workday, USAJOBS...)
 * is kept once (dedupKey). Rows are tagged board "stapply" so our own readers can replace them source by source. When the
 * whole file was read, rows of this source from Stapply not seen in this load close, unless the file holds fewer than
 * half of the open rows (a broken snapshot must not close everything). Decision D3 (Pedro, 2026-11-30): Stapply bootstraps
 * the 7M+ goal; D2: every role is stored (no "qualified" filter at ingest).
 */
import { createReadStream } from "node:fs";
import { createInterface } from "node:readline";
import { wdb } from "@/lib/world/db";
import { storeWorldRole, type WorkMode } from "@/lib/world/store";
import { htmlToStructuredText } from "@/lib/tech-jobs/text";
import { parseLocation } from "@/lib/geo/parse-location";

type Row = {
  global_id?: string; uuid?: string; url?: string; apply_url?: string; title?: string; company?: string; ats_type?: string; ats_id?: string;
  location?: string; country_iso?: string; is_remote?: boolean | null; workplace_type?: string | null; salary_summary?: string | null;
  description?: string | null; posted_at?: string | null; source_created_at?: string | null; locations?: unknown; is_stale?: boolean | null;
  employment_type?: string | null;
};

const clean = (s: unknown) => (typeof s === "string" ? s.replace(/\s+/g, " ").trim() : "");
const day = (s: unknown) => (typeof s === "string" && /^\d{4}-\d{2}-\d{2}/.test(s) ? s.slice(0, 10) : null);

export function stapplyWorkMode(r: Row): WorkMode {
  const w = clean(r.workplace_type).toLowerCase();
  if (w.includes("remote") || r.is_remote === true) return "remote";
  if (w.includes("hybrid")) return "hybrid";
  return "onsite";
}

/**
 * Countries of a Stapply row. Stapply geocodes with rules like our old ones and makes the same mistakes ("Zwolle, NL" →
 * Canada, "VA; MD; Bowie" → Vatican), so its country_iso only confirms the reading of the location text: it fills a
 * blank or breaks a tie, and never beats a named country or a state (AUDITORIA_LOCALIZACAO_WORLDWIDE_2026-12-05 C).
 */
export function stapplyCountries(r: Row): string[] {
  const iso = clean(r.country_iso).toUpperCase();
  const p = parseLocation(clean(r.location), { hint: iso === "UK" ? "GB" : iso, hintTrust: "confirm" });
  return p.countries === "worldwide" ? ["worldwide"] : p.countries;
}

export function stapplyDescription(r: Row, source: string): string {
  const raw = typeof r.description === "string" ? r.description : "";
  const text = /<[a-z][^>]*>/i.test(raw) ? htmlToStructuredText(raw) : raw.replace(/\r/g, "").replace(/\n{3,}/g, "\n\n").trim();
  const facts = [clean(r.employment_type) && `• Employment type: ${clean(r.employment_type).replace(/_/g, " ")}`].filter(Boolean);
  return [text, ...facts, `Source: ${source} via the Stapply open jobs dataset (CC0), from the employer's or the public service's own posting.`].filter(Boolean).join("\n\n");
}

/**
 * Countries whose public employment service is loaded on its own (Bundesagentur for DE): EURES republishes those ads, so
 * EURES rows there are not stored (AUDITORIA_LOCALIZACAO_WORLDWIDE_2026-12-05 E, P2.1). Others (SE, CH, CA…) can be added
 * with WORLD_EURES_SKIP="DE,SE" once a sample confirms EURES only repeats them.
 */
export const euresSkipCountries = (env = process.env.WORLD_EURES_SKIP) => new Set((env ?? "DE").split(",").map((c) => c.trim().toUpperCase()).filter((c) => /^[A-Z]{2}$/.test(c)));

/** True when this row is a EURES copy of a country that has its own national source. */
export function euresDuplicate(source: string, countries: string[], skip = euresSkipCountries()): boolean {
  return source.toLowerCase() === "eures" && countries.length > 0 && skip.has(countries[0]);
}

/** The world-store input for one Stapply row, or null when it cannot be stored (stale, no title, company or link). */
export function stapplyRole(r: Row, source: string) {
  if (r.is_stale === true) return null;
  const title = clean(r.title).slice(0, 300);
  const company = clean(r.company).slice(0, 160);
  const url = clean(r.url) || clean(r.apply_url);
  if (!title || !company || !/^https?:\/\//.test(url)) return null;
  const id = clean(r.global_id) || clean(r.uuid) || `${clean(r.ats_id)}:${url}`;
  const countries = stapplyCountries(r);
  if (euresDuplicate(source, countries)) return null;
  const location = clean(r.location).slice(0, 300) || (countries[0] ?? "");
  const primary = {
    id: `st:${source}:${id}`.slice(0, 191), source: source.slice(0, 16), board: "stapply", company, title, location, countries, url: url.slice(0, 1000),
    applyUrl: (clean(r.apply_url) || url).slice(0, 1000), description: stapplyDescription(r, source), postedAt: day(r.posted_at) ?? day(r.source_created_at),
    workMode: stapplyWorkMode(r), salary: clean(r.salary_summary).slice(0, 160) || null,
  };
  return { primary, title, countries, location, postedAt: primary.postedAt, variants: null };
}

/**
 * Closes the rows of a source not seen in this load, 1 000 ids at a time with a pause, instead of one updateMany over
 * hundreds of thousands of rows that always ended in "Lock wait timeout exceeded" (EURES, Oracle, Built In:
 * AUDITORIA_LOCALIZACAO_WORLDWIDE_2026-12-05 F, P2.4). Each batch is its own short statement; the id cursor makes it resumable.
 */
export async function closeUnseen(
  db: Pick<ReturnType<typeof wdb>, "worldJob">,
  source: string,
  start: Date,
  { batch = 1000, pauseMs = 1000, sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms)) } = {},
): Promise<number> {
  let closed = 0;
  let after = "";
  for (let guard = 0; guard < 100_000; guard++) {
    const rows = await db.worldJob.findMany({
      where: { source, board: "stapply", closedAt: null, lastSeenAt: { lt: start }, ...(after && { id: { gt: after } }) },
      select: { id: true }, orderBy: { id: "asc" }, take: batch,
    });
    if (!rows.length) break;
    after = rows[rows.length - 1].id;
    closed += (await db.worldJob.updateMany({ where: { id: { in: rows.map((r) => r.id) }, closedAt: null }, data: { closedAt: new Date(), missCount: 1 } })).count;
    if (rows.length < batch) break;
    await sleep(pauseMs);
  }
  return closed;
}

async function main() {
  const [source, file] = process.argv.slice(2);
  const conc = Number(process.argv[process.argv.indexOf("--concurrency") + 1]) || 8;
  if (!source || !file) throw new Error("usage: world-stapply-load.ts <source> <file.jsonl> [--concurrency N]");
  const db = wdb();
  const start = new Date();
  const counts: Record<string, number> = { lines: 0, skipped: 0, added: 0, updated: 0, same: 0, duplicate: 0, full: 0, errors: 0 };
  const inflight = new Set<Promise<void>>();
  const rl = createInterface({ input: createReadStream(file, "utf8"), crlfDelay: Infinity });
  const t0 = Date.now();
  for await (const line of rl) {
    if (!line.trim()) continue;
    counts.lines++;
    let g: ReturnType<typeof stapplyRole> = null;
    try { g = stapplyRole(JSON.parse(line) as Row, source); } catch { counts.errors++; continue; }
    if (!g) { counts.skipped++; continue; }
    const p = storeWorldRole(g, start).then((o) => { counts[o] = (counts[o] ?? 0) + 1; }).catch((e) => { counts.errors++; if (counts.errors < 5) console.error("[stapply] store failed", e instanceof Error ? e.message.slice(0, 160) : e); })
      .finally(() => inflight.delete(p));
    inflight.add(p);
    if (inflight.size >= conc) await Promise.race(inflight);
    if (counts.lines % 20000 === 0) console.log(`[stapply] ${source} ${counts.lines} lines, ${Math.round(counts.lines / ((Date.now() - t0) / 1000))}/s`, JSON.stringify(counts));
  }
  await Promise.all(inflight);
  const stored = counts.added + counts.updated + counts.same;
  const open = await db.worldJob.count({ where: { source: source.slice(0, 16), board: "stapply", closedAt: null } });
  let closed = 0;
  if (stored >= open * 0.5) closed = await closeUnseen(db, source.slice(0, 16), start);
  console.log(`[stapply] ${source} done in ${Math.round((Date.now() - t0) / 1000)} s`, JSON.stringify({ ...counts, closed, open }));
  await db.$disconnect();
}

if (process.argv[1]?.endsWith("world-stapply-load.ts")) main().catch((e) => { console.error(e); process.exit(1); });

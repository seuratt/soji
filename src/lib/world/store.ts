import { createHash } from "node:crypto";
import { brotliCompressSync, brotliDecompressSync, constants, gunzipSync } from "node:zlib";
import { Prisma } from "@/generated/prisma-world";
import { wdb } from "./db";
import { techSlug } from "@/lib/tech-jobs/crawl";
import { areaOf, regionsOf } from "@/lib/tech-jobs/classify";
import { wordCount } from "@/lib/tech-jobs/text";
import { summaryOf } from "@/lib/tech-jobs/queries";
import { roleSignals } from "./signals";
import { foldTown, norm, parseLocation } from "@/lib/geo/parse-location";
import { unconfirmedStateCode } from "@/lib/geo/job-geo";
import { baseTitle, groupClones, mergeGroup, type CloneInput, type Variant } from "@/lib/tech-jobs/clones";
import { factsForWorldJob } from "./facts";
import { afterWorldWrite, appFacetsFor } from "./app-facets";

/**
 * Worldwide Jobs storage (analysis ANALISE_WORLDWIDE_JOBS.md; Pedro 2026-11-27: every board we can read, as long as no role is
 * stored twice). Three guards against duplicates:
 *  1. externalId is unique (one row per posting id; Workday uses tenant + requisition, so one requisition on two sites is one row);
 *  2. copies of one role per city or country on one board become one row with per-location links (clones.ts);
 *  3. dedupKey (company + title without places + work mode + place): the same role on two boards or two sources is stored once.
 * Remote roles are never stored here in full: they belong to Tech & Startups (mirror.ts adds a short entry pointing there).
 */
export type WorkMode = "remote" | "hybrid" | "onsite";
export const WORK_MODES: readonly WorkMode[] = ["remote", "hybrid", "onsite"];

/** Descriptions are stored compressed with brotli (measured 2026-11-27 on 2 000 roles: 5.3 KB of text → 1.8 KB; gzip gave 2.4 KB). */
export const gz = (text: string) =>
  brotliCompressSync(Buffer.from(text, "utf8"), { params: { [constants.BROTLI_PARAM_QUALITY]: 10, [constants.BROTLI_PARAM_MODE]: constants.BROTLI_MODE_TEXT } });
/** Reads brotli, or gzip (rows written before the switch start with 1f 8b). */
export const gunz = (buf: Uint8Array | null | undefined) => {
  if (!buf || !buf.length) return "";
  const b = Buffer.from(buf);
  return (b[0] === 0x1f && b[1] === 0x8b ? gunzipSync(b) : brotliDecompressSync(b)).toString("utf8");
};

/**
 * The world database had a 3 GB cap on Hostinger shared hosting: new roles stop at this size (open ones keep updating), so it
 * never fills up. On the dedicated VPS (2026-11-30, 200 GB disk) WORLD_DB_LIMIT_GB raises it (e.g. 150).
 */
/** True when the world database is the dedicated VPS (WORLD_DB_LIMIT_GB set): word search and the VPS indexes are on. */
export const worldOnVps = () => Number(process.env.WORLD_DB_LIMIT_GB) > 0;
export const WORLD_DB_LIMIT_BYTES = (Number(process.env.WORLD_DB_LIMIT_GB) > 0 ? Number(process.env.WORLD_DB_LIMIT_GB) : 2.7) * 1024 ** 3;
let sizeCache: { at: number; bytes: number } | null = null;
/** True when the world database is near its cap. Measured at most every 10 minutes. */
export async function worldDbFull(): Promise<boolean> {
  if (!sizeCache || Date.now() - sizeCache.at > 600_000) {
    const rows = await wdb().$queryRawUnsafe<{ b: bigint | number | null }[]>("SELECT SUM(data_length + index_length) AS b FROM information_schema.tables WHERE table_schema = DATABASE()");
    sizeCache = { at: Date.now(), bytes: Number(rows[0]?.b ?? 0) };
  }
  return sizeCache.bytes >= WORLD_DB_LIMIT_BYTES;
}

/**
 * Roles outside "qualified work" (Pedro's poll, 2026-11-27: office, tech, health, engineering, finance, management, B2B sales;
 * internships and entry level count as qualified). Retail floor, warehouse, driving, food service and cleaning stay out.
 */
const NOT_QUALIFIED = /\b(cashier|warehouse (associate|worker|operative|operator|team member)|order picker|picker|packer|forklift|delivery driver|truck driver|cdl\b|crew member|store associate|retail (sales )?associate|sales floor|barista|line cook|prep cook|dishwasher|housekeep(er|ing)|janitor|custodian|cleaner|stocker|shelf stacker|merchandiser|bartender|busser|valet|courier|car wash)\b/i;
export const qualified = (title: string) => !NOT_QUALIFIED.test(title);

const squash = (x: string) => x.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, " ").trim();
const COMPANY_SUFFIX = /\b(inc|llc|ltd|limited|corp|corporation|gmbh|ag|sa|s a|bv|plc|co|group|holdings?)\b/g;

/** The same role on two boards gives the same key: employer without legal suffix, title without places, work mode, first place. */
export function dedupKeyOf(company: string, title: string, location: string, workMode: WorkMode): string {
  const place = squash(location.split(/[,·|;]| \+\d/)[0] ?? "");
  const who = squash(company).replace(COMPANY_SUFFIX, " ").replace(/\s+/g, " ").trim();
  return createHash("sha1").update([who, squash(baseTitle(title, location)), workMode, place].join("|")).digest("hex");
}

/**
 * Public employment services and the portals that republish them (AUDITORIA_LOCALIZACAO_WORLDWIDE_2026-12-05 E): EURES
 * republishes the Bundesagentur's ads with a district instead of the town, the official occupation added to the title and
 * the employer without "SE"/"KG", so the general key never matches. Their key keeps the town (first word of the first place,
 * postcode removed: "88400 Biberach an der Riß" and "Biberach" match) and the state: QA B 2026-12-05 found that a key without
 * the town merged one employer's ads for the same job in different towns (Manpower "Staplerfahrer" Nürnberg vs München).
 */
export const PUBLIC_SOURCES = new Set(["eures", "bundesagentur", "arbetsformedlin", "arbetsformedling", "jobsch", "jobbankca", "jobbank", "francetravail", "poleemploi", "vdab", "forem", "actiris"]);
const PUBLIC_COMPANY_SUFFIX = /\b(se|kg|kgaa|ohg|gbr|mbh|ug|e k|ek|ev|e v|gmbh co kg|ag co kg|inc|llc|ltd|limited|corp|corporation|gmbh|ag|sa|s a|bv|plc|co|group|holdings?|ab|as|oy|sarl|sas|srl|spa|nv)\b/g;
/** "Kunsthandwerker (m/w/d) (Kunsthandwerker/in)" → "kunsthandwerker". */
export const publicTitle = (title: string) =>
  squash(title.replace(/\((?:[mwdfhx]\s*[/|,]\s*){1,3}[mwdfhx]\*?\)|\b[mwd]\s*\/\s*[mwd]\s*\/\s*[mwd]\b/gi, " ").replace(/\([^)]*\)/g, " "));
/** Accent-free lower case that keeps every letter: "München" → "munchen", "Pleß" → "pless" (squash would cut "mu nchen"). */
export { foldTown };
/**
 * Town of a public-service location for the key: the whole first place without postcode, accents folded
 * ("87773 Pleß, Bayern" → "pless", "Mülheim an der Ruhr" → "mulheim an der ruhr"). Empty when the first place is not a town
 * (a state, region or country only: "Schleswig-Holstein", "Västra Götalands län", "DE (DEA2D)"), so such rows keep the
 * general key instead of a fake town. Limitation: a district written like a town ("Calvados", "Unterallgäu") still reads as
 * one, so EURES rows that give only the district do not meet the national ad (docs/RUNBOOK_WORLD_GEO_BACKFILL.md).
 */
export function publicTownOf(location: string): string {
  const first = (location.split(/[,;|·]/)[0] ?? "").replace(/\b[A-Z]{0,2}-?\d{3,6}\b/g, " ").trim();
  if (!first || !parseLocation(first).locality) return "";
  return foldTown(first);
}
/** Key for public-service roles: employer, title without gender markers or the official occupation, country, state. */
export function publicDedupKeyOf(company: string, title: string, country: string, region: string | null, workMode: WorkMode, town: string): string {
  const who = squash(company.replace(/&/g, " ")).replace(PUBLIC_COMPANY_SUFFIX, " ").replace(/\s+/g, " ").trim();
  return createHash("sha1").update(["pub", who, publicTitle(title), workMode, country.toUpperCase(), squash(region ?? ""), town].join("|")).digest("hex");
}

/** German states as EURES and the Bundesagentur write them, one key each ("Baden Wuerttemberg", "Baden-Württemberg" → bw). */
const DE_STATE: Record<string, string> = {
  "baden wurttemberg": "bw", "baden wuerttemberg": "bw", bw: "bw", bayern: "by", bavaria: "by", by: "by", berlin: "be", be: "be", brandenburg: "bb", bb: "bb",
  bremen: "hb", hb: "hb", hamburg: "hh", hh: "hh", hessen: "he", hesse: "he", he: "he", "mecklenburg vorpommern": "mv", mv: "mv", niedersachsen: "ni",
  "lower saxony": "ni", ni: "ni", nds: "ni", "nordrhein westfalen": "nw", "north rhine westphalia": "nw", nw: "nw", nrw: "nw", "rheinland pfalz": "rp",
  "rhineland palatinate": "rp", rp: "rp", saarland: "sl", sl: "sl", sachsen: "sn", saxony: "sn", sn: "sn", "sachsen anhalt": "st", "saxony anhalt": "st",
  st: "st", "schleswig holstein": "sh", sh: "sh", thuringen: "th", thueringen: "th", thuringia: "th", th: "th",
};
/** The state of a public-service location, comparable across sources (German states mapped to one code). */
export function publicRegionOf(location: string): { country: string; region: string | null } {
  const p = parseLocation(location);
  const region = p.region ? norm(p.region) : null;
  return { country: p.primary, region: region && p.primary === "DE" ? (DE_STATE[region] ?? region) : region };
}

/** The first country of the role, for the country filter ("" for worldwide or unknown). */
export const primaryCountry = (countries: string[]) => (countries.includes("worldwide") ? "" : (countries.find((c) => /^[A-Z]{2}$/i.test(c)) ?? "").toUpperCase());

/** A grouped role's location line without the remote wording clones.ts uses ("Remote · Lisbon, Porto" → "Lisbon, Porto"). */
const placesLine = (line: string, fallback: string) => {
  const s = line.replace(/^Remote\s*·\s*/i, "").trim();
  return !s || /^remote$/i.test(s) ? fallback : s;
};

/**
 * Key transition for public-service roles (QA B round 4). Production stored every row with the general key (dedupKeyOf);
 * this branch gives public-service rows their own key (publicDedupKeyOf). An unchanged row keeps its stored key ("same" does
 * not rewrite it), and twins are looked up only for new ids, so without a transition a copy from another source would no
 * longer find the row stored under the old key and would come back as its own role. Until the transition ends, the twin
 * lookup of a public-service role checks both keys (`dedupKey IN (public, general)`, one index read).
 * Every other source (aggregators such as Stapply included) does the same the other way round, permanently (Pedro
 * 2026-12-05): its key stays the general one and its lookup always also checks the public key its location gives, so an
 * aggregator copy of a public-service ad stored under the public key is caught as a twin. WORLD_DEDUP_TRANSITION_END applies
 * only to public-service ids looking up the old general key.
 *
 * WORLD_DEDUP_TRANSITION_END: ISO date the transition ends (default below), or "off" to end it now. End it once every open
 * public-service row has been rewritten or re-keyed (docs/RUNBOOK_WORLD_GEO_BACKFILL.md, optional re-key script).
 */
export const DEDUP_TRANSITION_END_DEFAULT = "2027-02-01";
/** True while the key transition lasts (WORLD_DEDUP_TRANSITION_END). */
export function dedupTransitionOn(now = new Date(), env = process.env.WORLD_DEDUP_TRANSITION_END): boolean {
  const raw = (env ?? "").trim();
  if (raw.toLowerCase() === "off") return false;
  const end = Date.parse(raw || DEDUP_TRANSITION_END_DEFAULT);
  const until = Number.isNaN(end) ? Date.parse(DEDUP_TRANSITION_END_DEFAULT) : end;
  return now.getTime() < until;
}
/** Keys the twin lookup checks: the role's own key, plus the other keys while the transition lasts. */
export function dedupTwinKeys(key: string, otherKeys: string | (string | null)[], now = new Date(), env = process.env.WORLD_DEDUP_TRANSITION_END): string[] {
  const others = (Array.isArray(otherKeys) ? otherKeys : [otherKeys]).filter((k): k is string => !!k && k !== key);
  return others.length && dedupTransitionOn(now, env) ? [key, ...new Set(others)] : [key];
}

/** The public-service key a location gives (any source), or null when its first place is not a town or no country is read. */
export function publicKeyFor(company: string, title: string, location: string, workMode: WorkMode): string | null {
  const town = publicTownOf(location);
  if (!town) return null;
  const r = publicRegionOf(location);
  return r.country ? publicDedupKeyOf(company, title, r.country, r.region, workMode, town) : null;
}

/**
 * Countries a new or changed row is stored with (QA B round 6/7, Pedro): the reader's list, except that a main country that
 * rests only on an unconfirmed code that is also a country, with positive evidence for that country, gives way to it
 * ("Kenitra, MA, 14000" is stored as Morocco, not the US; "Erie PA, 16502", "Pueblo, CO" stay US). The same
 * rule the role page and the backfill use (job-geo unconfirmedStateCode / storedLooksMisread). Only lines with a two-letter
 * token are parsed again, so ingest stays fast.
 */
export function storeCountries(location: string, countries: string[]): string[] {
  if (!countries.length || countries[0] === "worldwide" || !/\b[A-Za-z]{2}\b/.test(location)) return countries;
  const p = parseLocation(location);
  const code = p.primary === countries[0] ? unconfirmedStateCode(location, p) : null;
  // The country the evidence shows leads; no other code of the reader's list is promoted to main country (QA B round 7).
  return code ? [code, ...countries.filter((c) => c !== p.primary && c !== code)] : countries;
}

export type WorldInput = CloneInput & { source: string; board: string; workMode: WorkMode; salary?: string | null };
export type StoreOutcome = "added" | "updated" | "same" | "duplicate" | "taken" | "full";

type Group = { primary: WorldInput; title: string; countries: string[] | "worldwide"; location: string; postedAt: string | null; variants: Variant[] | null };

/** Writes one role (or one grouped role). Unchanged rows only get their "seen" date. */
export async function storeWorldRole(g: Group, now = new Date()): Promise<StoreOutcome> {
  const db = wdb();
  const p = g.primary;
  const location = (g.variants ? placesLine(g.location, p.location) : p.location || g.location).slice(0, 300);
  const isPublic = PUBLIC_SOURCES.has(p.source.toLowerCase());
  // No town read (a bare state or country line): the general key, which keeps the whole first place.
  const generalKey = dedupKeyOf(p.company, g.title, location, p.workMode);
  const publicKey = isPublic ? publicKeyFor(p.company, g.title, location, p.workMode) : null;
  const dedupKey = publicKey ?? generalKey;
  const existing = await db.worldJob.findUnique({ where: { externalId: p.id }, select: { id: true, title: true, location: true, words: true, closedAt: true, workMode: true } });
  const words = wordCount(p.description);
  if (existing && !existing.closedAt && existing.title === g.title.slice(0, 300) && existing.location === location && existing.words === words && existing.workMode === p.workMode) {
    await db.worldJob.update({ where: { id: existing.id }, data: { lastSeenAt: now, missCount: 0 } });
    return "same";
  }
  // Only new or changed rows are read again ("same" rows above never pay for it).
  const countries = storeCountries(location, g.countries === "worldwide" ? ["worldwide"] : g.countries);
  let takeover: string | null = null;
  if (!existing) {
    // Public-service roles also look under the old general key until the transition ends; every other source always also
    // under the public key. One indexed read either way.
    const keys = isPublic ? dedupTwinKeys(dedupKey, [generalKey], now) : [...new Set([dedupKey, publicKeyFor(p.company, g.title, location, p.workMode)].filter((k): k is string => !!k))];
    const twin = await db.worldJob.findFirst({ where: { dedupKey: keys.length > 1 ? { in: keys } : dedupKey, closedAt: null, externalId: { not: p.id } }, select: { id: true, board: true } });
    // A role first stored from the Stapply snapshot is taken over by our own reader of the same board: the row (and its page
    // address) stays, but from now on our fresher read updates and closes it.
    if (twin && twin.board === "stapply" && p.board !== "stapply") takeover = twin.id;
    else if (twin) {
      await db.worldJob.update({ where: { id: twin.id }, data: { lastSeenAt: now, missCount: 0 } });
      return "duplicate";
    }
  }
  const fields = {
    source: p.source, board: p.board.slice(0, 120), company: p.company.slice(0, 160), title: g.title.slice(0, 300), url: p.url.slice(0, 1000),
    applyUrl: p.applyUrl?.slice(0, 1000) ?? null, location, countries, country: primaryCountry(countries), regions: regionsOf(countries),
    workMode: p.workMode, area: areaOf(g.title), summary: summaryOf(p.description).slice(0, 220), descZ: gz(p.description), words,
    salary: p.salary?.slice(0, 160) ?? null,
    ...roleSignals(p.description, { salary: p.salary, country: primaryCountry(countries), workMode: p.workMode }), variants: g.variants ? (g.variants as unknown as Prisma.InputJsonValue) : Prisma.DbNull,
    techSlug: null, dedupKey, postedAt: g.postedAt ? new Date(g.postedAt) : null, lastSeenAt: now, missCount: 0, closedAt: null,
    // APP-549 · structured facts for the App's matching (APP-547 rules; the board's work mode, offices, salary, visa).
    // APP-553 · the App's filter facets (kinds, areas, sectors, level, city).
    ...appFacetsFor({ title: g.title, company: p.company, description: p.description, location, country: primaryCountry(countries), workMode: p.workMode }),
    facts: factsForWorldJob({ title: g.title, location, countries, workMode: p.workMode, salary: p.salary ?? null, description: p.description }) as unknown as Prisma.InputJsonValue,
  };
  if (existing) {
    await db.worldJob.update({ where: { id: existing.id }, data: fields });
    await afterWorldWrite([existing.id]);
    return "updated";
  }
  if (takeover !== null) {
    try {
      await db.worldJob.update({ where: { id: takeover }, data: { externalId: p.id, ...fields } });
      await afterWorldWrite([takeover]);
    } catch (e) {
      if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") return "duplicate";
      throw e;
    }
    return "taken";
  }
  if (await worldDbFull()) return "full";
  try {
    const made = await db.worldJob.create({ data: { externalId: p.id, slug: techSlug(g.title, p.company, p.id), firstSeenAt: now, ...fields }, select: { id: true } });
    await afterWorldWrite([made.id]);
  } catch (e) {
    // Created a moment ago by another lane (same requisition on two sites): it is the same role.
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") return "duplicate";
    throw e;
  }
  return "added";
}

export type WorldBoardResult = { added: number; updated: number; same: number; duplicates: number; closed: number; full: number; taken?: number };

/**
 * One board read by the Tech & Startups crawl (Greenhouse, Lever, Ashby): its hybrid and on-site roles, grouped and stored;
 * roles of the board missing from 2 successful reads in a row close (like TechJob). Never called for a board that failed.
 */
export async function syncWorldBoard(board: string, items: WorldInput[], now = new Date(), alsoSeen: string[] = []): Promise<WorldBoardResult> {
  const db = wdb();
  const res: WorldBoardResult = { added: 0, updated: 0, same: 0, duplicates: 0, closed: 0, full: 0, taken: 0 };
  const stored = new Set((await db.worldJob.findMany({ where: { board, externalId: { in: items.length ? items.map((i) => i.id) : ["-"] } }, select: { externalId: true } })).map((r) => r.externalId));
  // Copies are grouped per work mode: an on-site and a hybrid posting of one title are different jobs.
  const groups = WORK_MODES.flatMap((m) => groupClones(items.filter((i) => i.workMode === m)).map((g) => mergeGroup(g, stored)));
  for (const g of groups) {
    const out = await storeWorldRole(g, now);
    if (out === "added") res.added++; else if (out === "taken") res.taken = (res.taken ?? 0) + 1; else if (out === "updated") res.updated++; else if (out === "same") res.same++; else if (out === "full") res.full++; else res.duplicates++;
  }
  const absorbed = groups.flatMap((g) => g.absorbed);
  if (absorbed.length) res.closed += (await db.worldJob.updateMany({ where: { board, closedAt: null, externalId: { in: absorbed } }, data: { closedAt: now, missCount: 2 } })).count;
  // Roles the reader saw in the board's list but did not read again (we already hold their full ad): seen, not missing.
  for (let i = 0; i < alsoSeen.length; i += 500) {
    await db.worldJob.updateMany({ where: { board, closedAt: null, externalId: { in: alsoSeen.slice(i, i + 500) } }, data: { lastSeenAt: now, missCount: 0 } });
  }
  res.same += alsoSeen.length;
  const seen = [...groups.map((g) => g.primary.id), ...absorbed, ...alsoSeen];
  const missing = await db.worldJob.findMany({ where: { board, techSlug: null, closedAt: null, externalId: { notIn: seen.length ? seen : ["-"] } }, select: { id: true, missCount: true } });
  for (const m of missing) {
    const missCount = m.missCount + 1;
    await db.worldJob.update({ where: { id: m.id }, data: { missCount, ...(missCount >= 2 && { closedAt: now }) } });
    if (missCount >= 2) res.closed++;
  }
  return res;
}

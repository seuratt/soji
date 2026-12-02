import { wdb } from "./db";
import { gunz, type WorkMode } from "./store";
import { typesFromText, type EmploymentType } from "@/lib/jobs/facts";
import { jobAreas, jobLevel, jobSectors } from "@/lib/app/job-filters";
import { jobWorkTypes } from "@/lib/app/job-work-types";
import type { WorkType } from "@/lib/app/profile-wizard";

/**
 * APP-553 · The App's filter facets of a Worldwide role, stored as plain columns so the App's filters read them in the
 * database (never a scan of the facts JSON): kinds of work, APP-551 areas, sectors, level (title words) and the first
 * office's city. Lists are stored as ",a,b," (LIKE '%,a,%'). Same rules as the SOJI / Tech rows in the browser
 * (job-filters.ts `jobFacets`), so a filter means one thing everywhere.
 *
 * New and changed roles get them when stored (store.ts, workday.ts). Older rows carry a lower `appV`: `backfillAppFacets`
 * fills them (scripts/world-app-facets.ts, manual or from the snapshot cron in slices). Bump APP_FACETS_VERSION when a rule
 * changes so every row is read again. A row without them simply matches no App facet filter until it is filled.
 */
export const APP_FACETS_VERSION = 4;

export type AppFacetColumns = { appKinds: string; appAreas: string; appSectors: string; appLevel: string; appCity: string; appV: number };

const KIND: Record<EmploymentType, WorkType> = { FULL_TIME: "fulltime", PART_TIME: "parttime", CONTRACT: "contract", HOURLY: "hourly" };
const packed = (v: readonly string[]) => (v.length ? `,${v.join(",")},` : "");
export const unpack = (v: string | null | undefined) => (v ? v.split(",").filter(Boolean) : []);

/** US states, Canadian provinces and other region names that boards write where a city should be (QA I12). */
const REGION_NAMES = new Set([
  ..."alabama alaska arizona arkansas california colorado connecticut delaware florida georgia hawaii idaho illinois indiana iowa kansas kentucky louisiana maine maryland massachusetts michigan minnesota mississippi missouri montana nebraska nevada ohio oklahoma oregon pennsylvania tennessee texas utah vermont virginia wisconsin wyoming ontario quebec alberta manitoba saskatchewan england scotland wales bavaria catalonia emea apac latam americas europe".split(" "),
  "new hampshire", "new jersey", "new mexico", "new york state", "north carolina", "north dakota", "rhode island", "south carolina", "south dakota",
  "west virginia", "washington state", "district of columbia", "nova scotia", "british columbia", "northern ireland", "ile-de-france",
]);
/** City aliases folded into one name (QA I12: "New York", "New York City", "NYC" were five cities). */
const CITY_ALIASES: Record<string, string> = {
  "new york city": "New York", nyc: "New York", ny: "New York", "new york city (nyc)": "New York", "new york, ny": "New York", "nyc metro": "New York",
  "sf": "San Francisco", "san francisco bay area": "San Francisco", "bay area": "San Francisco", "washington dc": "Washington", "washington d.c.": "Washington",
  "lisboa": "Lisbon", "münchen": "Munich", "muenchen": "Munich", "köln": "Cologne", "wien": "Vienna", "praha": "Prague", "warszawa": "Warsaw", "milano": "Milan",
  "roma": "Rome", "bruxelles": "Brussels", "brussel": "Brussels", "zürich": "Zurich", "genève": "Geneva", "den haag": "The Hague", "københavn": "Copenhagen",
};
const NOT_A_PLACE = /\d|\b(hours?|hybrid|on-?site|in[- ]office|remote|anywhere|worldwide|multiple|locations?|various|flexible|cent(er|re)|excellence|plant|warehouse|distribution|store|site|tbd|n\/a)\b/i;

/**
 * "Lisbon, Portugal" → "Lisbon"; "Portugal - Lisbon Office" / "UK-Bristol" → "Lisbon" / "Bristol"; "New York City" / "NYC" →
 * "New York". "Hybrid", "United States", "California", "Zilch UK", "PT Hours", "Airside Center of Excellence" → "" (no city).
 * Conservative: anything that does not look like a place name is dropped.
 */
export function cityOf(location: string, countryName: (code: string) => string | undefined, country: string): string {
  const name = (country ? countryName(country) : undefined)?.toLowerCase();
  const first = location.split(/\s*[;|]\s*/)[0]?.split(",")[0]?.replace(/\s*\+\d+$/, "").trim() ?? "";
  const parts = first
    .replace(/^[A-Z]{2,3}\s*-\s*(?=[A-Za-z])/, "") // "UK-Bristol", "US - Austin"
    .split(/\s+[-–]\s+/)
    .map((x) => x.replace(/\b(office|hub|hq|headquarters|campus)\b/gi, "").replace(/\s+/g, " ").trim())
    .filter(Boolean);
  const isCountry = (x: string) => x.toLowerCase() === name || x.toUpperCase() === country || /^(united states( of america)?|usa|us|uk|united kingdom)$/i.test(x);
  const city = parts.find((x) => !isCountry(x)) ?? "";
  if (!city || NOT_A_PLACE.test(city)) return "";
  const low = city.toLowerCase();
  if (CITY_ALIASES[low]) return CITY_ALIASES[low];
  // A region where the city should be, or "<Company> UK" (a name followed by a country code).
  if (REGION_NAMES.has(low) || /\s(uk|us|usa|eu|emea)$/i.test(city)) return "";
  return city.slice(0, 80);
}

/** The posting key of a city ("Lisbon" → "ct:lisbon"); the same fold as the filter's city. */
export const cityKey = (city: string) => `ct:${city.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().slice(0, 80)}`;

const EN = new Intl.DisplayNames(["en"], { type: "region" });
const enName = (c: string) => {
  try {
    return EN.of(c);
  } catch {
    return undefined;
  }
};

export function appFacetsFor(r: { title: string; company: string; description: string; location: string; country: string; workMode: WorkMode | string }): AppFacetColumns {
  const stated = typesFromText(r.description).map((t) => KIND[t]);
  // The same kinds the App row shows (jobWorkTypes: stated kinds, else the title's words, else full time).
  const kinds = jobWorkTypes({ source: "world", title: r.title, employmentTypes: stated.length ? [...new Set(stated)] : null }) ?? [];
  return {
    appKinds: packed(kinds),
    appAreas: packed(jobAreas(r.title)),
    appSectors: packed(jobSectors(r.title, r.company)),
    appLevel: jobLevel(r.title) ?? "",
    appCity: cityOf(r.location, enName, r.country),
    appV: APP_FACETS_VERSION,
  };
}

/** One batch of open, non-mirrored rows below the current version. `done` once none is left. */
export async function backfillAppFacets(batch = 500): Promise<{ read: number; done: boolean }> {
  const db = wdb();
  const rows = await db.worldJob.findMany({
    where: { techSlug: null, OR: [{ appV: null }, { appV: { lt: APP_FACETS_VERSION } }] },
    select: { id: true, title: true, company: true, location: true, country: true, workMode: true, descZ: true },
    orderBy: { id: "asc" },
    take: batch,
  });
  for (const r of rows) await db.worldJob.update({ where: { id: r.id }, data: appFacetsFor({ ...r, description: gunz(r.descZ) }) });
  await afterWorldWrite(rows.map((r) => r.id));
  return { read: rows.length, done: rows.length < batch };
}

/** The facet values of a stored row that get a posting row (WorldAppFacet). "lv:none", "kd:fulltime" and other broad values
 *  are read by walking the date index instead (they are common), so they get no postings. */
export type PostingRow = { appKinds: string | null; appAreas: string | null; appSectors: string | null; appLevel: string | null; appCity: string | null; visa: string | null; appReg: number | null; salaryMin: number | null; salaryCurrency: string | null };
export function postingKeys(r: PostingRow): string[] {
  const out = new Set<string>();
  if (r.appLevel) out.add(`lv:${r.appLevel}`);
  for (const k of unpack(r.appKinds)) if (k !== "fulltime") out.add(`kd:${k}`);
  for (const a of unpack(r.appAreas)) out.add(`ar:${a}`);
  for (const x of unpack(r.appSectors)) out.add(`sc:${x}`);
  if (r.appCity) out.add(cityKey(r.appCity));
  if (r.salaryMin != null && r.salaryCurrency) out.add(`py:${r.salaryCurrency.toUpperCase()}`);
  // Sponsorship signal for this role's country: the ad says yes, or (the ad says nothing and) a register of the country.
  if (r.visa === "yes" || (r.visa == null && r.appReg === 1)) out.add("sp:1");
  if (r.visa === "no") out.add("vs:no");
  return [...out];
}

/** Rewrites the postings of some roles (open hybrid / on-site, not mirrored); closed or remote ones lose theirs. */
export async function writePostings(ids: string[]): Promise<number> {
  if (!ids.length) return 0;
  const db = wdb();
  const rows = await db.worldJob.findMany({
    where: { id: { in: ids } },
    select: { id: true, country: true, workMode: true, postedAt: true, firstSeenAt: true, closedAt: true, techSlug: true, appKinds: true, appAreas: true, appSectors: true, appLevel: true, appCity: true, visa: true, appReg: true, salaryMin: true, salaryCurrency: true },
  });
  const data = rows
    .filter((r) => !r.closedAt && !r.techSlug && (r.workMode === "hybrid" || r.workMode === "onsite"))
    .flatMap((r) => postingKeys(r).map((k) => ({ k, country: r.country, workMode: r.workMode, postedAt: r.postedAt, firstSeenAt: r.firstSeenAt, jobId: r.id })));
  await db.$transaction([db.worldAppFacet.deleteMany({ where: { jobId: { in: ids } } }), db.worldAppFacet.createMany({ data, skipDuplicates: true })]);
  return data.length;
}

/** Postings of freshly stored roles; a failure never fails the store (the backfill script catches up). */
export async function writePostingsSafe(ids: string[]): Promise<void> {
  await writePostings(ids).catch((e) => console.error("[world] postings", e instanceof Error ? e.message.slice(0, 120) : "error"));
}

/** 1 when the company is in an active official sponsor register of `country` (registers.ts match rules), else 0. */
export async function appRegFor(company: string, country: string, city?: string | null): Promise<number> {
  if (!country) return 0;
  const { matchKey, sameEmployer } = await import("@/lib/visa-sponsors/registers");
  const key = matchKey(company);
  if (!key) return 0;
  const hits = await wdb().companyVisaSponsor.findMany({ where: { nameNorm: key.name, country, active: true }, select: { city: true }, take: 20 }).catch(() => []);
  return hits.some((h) => sameEmployer(key, h.city, city)) ? 1 : 0;
}

/**
 * Removes posting rows of roles closed since the last run (round 2 N8: never a read of every closed role), via the
 * (closedAt, postedAt) index, 5 000 roles per batch, at most 50 batches; the time of the run is kept in WorldCrawlState
 * ("app:purge"). The first run looks back 2 days.
 */
export async function purgeClosedPostings(maxBatches = 50): Promise<number> {
  const db = wdb();
  const st = await db.worldCrawlState.findUnique({ where: { source: "app:purge" }, select: { lastRunAt: true } });
  const since = st?.lastRunAt ?? new Date(Date.now() - 2 * 86_400_000);
  const started = new Date();
  let n = 0;
  let after = "";
  for (let i = 0; i < maxBatches; i++) {
    const rows = await db.worldJob.findMany({ where: { closedAt: { gte: since }, ...(after ? { id: { gt: after } } : {}) }, select: { id: true }, orderBy: { id: "asc" }, take: 5000 });
    if (!rows.length) break;
    n += (await db.worldAppFacet.deleteMany({ where: { jobId: { in: rows.map((r) => r.id) } } })).count;
    after = rows[rows.length - 1].id;
  }
  await db.worldCrawlState.upsert({ where: { source: "app:purge" }, create: { source: "app:purge", lastRunAt: started }, update: { lastRunAt: started } });
  return n;
}

/**
 * APP-553 round 2 R4 · THE refresh after any write to WorldJob rows (store, takeover, Workday copies / detach / reopen,
 * Workable copies, signals backfill, company cleanup): recomputes `appReg` (registers of the role's own country, registers.ts
 * rules) and rewrites the role's posting rows, so the App filters, counts and tag never go stale. Failures are logged, never
 * thrown (the snapshot script's reconcile pass catches up). Every writer calls this; app-facets.test.ts checks each file.
 */
export async function afterWorldWrite(ids: string[]): Promise<void> {
  if (!ids.length) return;
  try {
    const db = wdb();
    const rows = await db.worldJob.findMany({ where: { id: { in: ids } }, select: { id: true, company: true, country: true, appCity: true, appReg: true } });
    for (const r of rows) {
      const reg = await appRegFor(r.company, r.country, r.appCity);
      if (reg !== r.appReg) await db.worldJob.update({ where: { id: r.id }, data: { appReg: reg } });
    }
    await writePostings(ids);
  } catch (e) {
    console.error("[world] afterWorldWrite", e instanceof Error ? e.message.slice(0, 120) : "error");
  }
}

/**
 * Safety net (scripts/world-snapshots.ts): `n` open roles per run, in id order from a cursor kept in WorldCrawlState
 * ("app:reconcile"), get their postings compared with `postingKeys(role)` and rewritten when they differ. Bounded batches,
 * no whole-table lock; a full lap over 6–7M roles takes ~(rows / n) runs.
 */
export async function reconcileApp(n = 20_000): Promise<{ read: number; fixed: number; lap: boolean }> {
  const db = wdb();
  const st = await db.worldCrawlState.findUnique({ where: { source: "app:reconcile" }, select: { token: true } });
  let after = st?.token ?? "";
  let read = 0, fixed = 0, lap = false;
  while (read < n) {
    const rows = await db.worldJob.findMany({
      where: { closedAt: null, techSlug: null, workMode: { in: ["hybrid", "onsite"] }, ...(after ? { id: { gt: after } } : {}) },
      select: { id: true, appKinds: true, appAreas: true, appSectors: true, appLevel: true, appCity: true, visa: true, appReg: true, salaryMin: true, salaryCurrency: true },
      orderBy: { id: "asc" },
      take: 1000,
    });
    if (!rows.length) { after = ""; lap = true; break; }
    const have = await db.worldAppFacet.findMany({ where: { jobId: { in: rows.map((r) => r.id) } }, select: { jobId: true, k: true } });
    const byJob = new Map<string, Set<string>>();
    for (const h of have) (byJob.get(h.jobId) ?? byJob.set(h.jobId, new Set()).get(h.jobId)!).add(h.k);
    const stale = rows.filter((r) => {
      const want = postingKeys(r);
      const got = byJob.get(r.id) ?? new Set<string>();
      return want.length !== got.size || want.some((k) => !got.has(k));
    });
    if (stale.length) await afterWorldWrite(stale.map((r) => r.id));
    fixed += stale.length;
    read += rows.length;
    after = rows[rows.length - 1].id;
  }
  await db.worldCrawlState.upsert({ where: { source: "app:reconcile" }, create: { source: "app:reconcile", token: after }, update: { token: after, lastRunAt: new Date() } });
  return { read, fixed, lap };
}

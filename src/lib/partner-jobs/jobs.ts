import { wdb } from "@/lib/world/db";

/**
 * "More roles from our partners" (Pedro, 2026-11-30): a few roles from job-search partners shown under a Worldwide search, read
 * live and never stored as SOJI pages (summaries from aggregators would be thin pages and many repeat roles we already read
 * from employers' boards). Partners pay per click, so the links are marked sponsored. Report:
 * Candidaturas em Bulk/Estrategia Social/worldwide-jobs-2026-11-27/RELATORIO_USAJOBS_CAREERJET_JOOBLE_2026-11-30.md.
 *
 * Jooble: the key reads the U.S. index only and allows 100 requests a day (JOOBLE_DAILY keeps a margin), so it answers U.S.
 * searches. Careerjet: one locale per country; its API takes the visitor's IP and browser and only answers from IPs allowed in
 * the partner panel. Answers are kept CACHE_MS per search, so popular searches cost one request.
 */
export type PartnerName = "jooble" | "careerjet";
export type PartnerJob = { title: string; company: string; location: string; salary: string | null; snippet: string; url: string; date: string | null; via: PartnerName };
export type PartnerQuery = { q: string; loc: string; country: string; locale: string };
export type Visitor = { ip: string; userAgent: string };
export type PartnerResult = { via: PartnerName | null; jobs: PartnerJob[] };

export const SHOWN = 6;
export const CACHE_MS = 6 * 3_600_000;
export const JOOBLE_DAILY = 90;
export const CAREERJET_DAILY = 3_000;

/** Careerjet locale per country (the ones its API lists; others get no partner block). */
export const CAREERJET_LOCALE: Record<string, string> = {
  US: "en_US", GB: "en_GB", CA: "en_CA", AU: "en_AU", NZ: "en_NZ", IE: "en_IE", IN: "en_IN", ZA: "en_ZA", SG: "en_SG", PH: "en_PH", MY: "en_MY",
  DE: "de_DE", AT: "de_AT", CH: "de_CH", FR: "fr_FR", BE: "fr_BE", LU: "fr_LU", ES: "es_ES", MX: "es_MX", AR: "es_AR", CL: "es_CL", CO: "es_CO",
  PE: "es_PE", IT: "it_IT", NL: "nl_NL", PT: "pt_PT", BR: "pt_BR", PL: "pl_PL", SE: "sv_SE", DK: "da_DK", NO: "no_NO", FI: "fi_FI", CZ: "cs_CZ",
  HU: "hu_HU", SK: "sk_SK", TR: "tr_TR", JP: "ja_JP", KR: "ko_KR", VN: "vi_VN",
};
/** Country a search without a country filter is read in: the page's language. English pages search the U.S. (Jooble). */
const LOCALE_COUNTRY: Record<string, string> = { en: "US", pt: "PT", es: "ES", fr: "FR", de: "DE", it: "IT", hi: "IN" };

/** Which partner answers a search, and in which country. */
export function partnerFor(q: PartnerQuery): { via: PartnerName; country: string } | null {
  const country = q.country || LOCALE_COUNTRY[q.locale] || "US";
  if (country === "US" && process.env.JOOBLE_API_KEY) return { via: "jooble", country };
  if (CAREERJET_LOCALE[country] && process.env.CAREERJET_API_KEY) return { via: "careerjet", country };
  return null;
}

const strip = (s: unknown) => String(s ?? "").replace(/<[^>]*>/g, " ").replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/&#39;|&apos;/g, "'").replace(/&quot;/g, '"').replace(/\s+/g, " ").trim();
const short = (s: string, n: number) => (s.length > n ? `${s.slice(0, n - 1).trimEnd()}…` : s);
const https = (u: unknown) => (typeof u === "string" && /^https:\/\//.test(u) ? u : null);
const day = (d: unknown) => {
  const t = typeof d === "string" ? Date.parse(d) : NaN;
  return Number.isNaN(t) ? null : new Date(t).toISOString().slice(0, 10);
};

/** One Jooble answer item → PartnerJob (null without a title or an https link). */
export function fromJooble(j: Record<string, unknown>): PartnerJob | null {
  const url = https(j.link);
  const title = strip(j.title);
  if (!url || !title) return null;
  return { title: short(title, 120), company: short(strip(j.company), 80), location: short(strip(j.location), 80), salary: strip(j.salary) || null, snippet: short(strip(j.snippet), 220), url, date: day(j.updated), via: "jooble" };
}

/** One Careerjet answer item → PartnerJob. */
export function fromCareerjet(j: Record<string, unknown>): PartnerJob | null {
  const url = https(j.url);
  const title = strip(j.title);
  if (!url || !title) return null;
  return { title: short(title, 120), company: short(strip(j.company), 80), location: short(strip(j.locations), 80), salary: strip(j.salary) || null, snippet: short(strip(j.description), 220), url, date: day(j.date), via: "careerjet" };
}

export type Fetcher = (url: string, init: RequestInit) => Promise<Response>;

async function jooble(q: PartnerQuery, fetcher: Fetcher): Promise<PartnerJob[]> {
  const res = await fetcher(`https://jooble.org/api/${process.env.JOOBLE_API_KEY}`, {
    method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ keywords: q.q, location: q.loc, page: "1", ResultOnPage: String(SHOWN * 4) }), signal: AbortSignal.timeout(8_000),
  });
  if (!res.ok) throw new Error(`jooble http ${res.status}`);
  const body = (await res.json()) as { jobs?: Record<string, unknown>[] };
  return (body.jobs ?? []).map(fromJooble).filter((j): j is PartnerJob => j !== null);
}

async function careerjet(q: PartnerQuery, country: string, who: Visitor, fetcher: Fetcher): Promise<PartnerJob[]> {
  const qs = new URLSearchParams({ locale_code: CAREERJET_LOCALE[country], keywords: q.q, location: q.loc, page_size: String(SHOWN * 4), fragment_size: "220", user_ip: who.ip, user_agent: who.userAgent.slice(0, 300) || "Mozilla/5.0" });
  const res = await fetcher(`https://search.api.careerjet.net/v4/query?${qs}`, {
    headers: { Authorization: `Basic ${Buffer.from(`${process.env.CAREERJET_API_KEY}:`).toString("base64")}` }, signal: AbortSignal.timeout(8_000),
  });
  if (!res.ok) throw new Error(`careerjet http ${res.status}`);
  const body = (await res.json()) as { type?: string; jobs?: Record<string, unknown>[] };
  // "LOCATIONS" means the place was not found or was ambiguous: no roles to show.
  return body.type === "JOBS" ? (body.jobs ?? []).map(fromCareerjet).filter((j): j is PartnerJob => j !== null) : [];
}

/** One request more for a partner today, or false when its daily allowance is used (count kept in WorldCrawlState). */
export async function takeBudget(name: PartnerName, limit: number, now = new Date()): Promise<boolean> {
  const db = wdb();
  const source = `budget:${name}`;
  const today = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
  await db.worldCrawlState.upsert({ where: { source }, create: { source, cursor: 0, lastRunAt: today }, update: {} });
  await db.worldCrawlState.updateMany({ where: { source, OR: [{ lastRunAt: null }, { lastRunAt: { lt: today } }] }, data: { cursor: 0, lastRunAt: today } });
  return (await db.worldCrawlState.updateMany({ where: { source, cursor: { lt: limit } }, data: { cursor: { increment: 1 } } })).count === 1;
}

/** At most two roles per employer, in the partner's order: one agency's dozen near-identical travel postings would fill the block. */
export function varied(jobs: PartnerJob[], n = SHOWN): PartnerJob[] {
  const per = new Map<string, number>();
  const out: PartnerJob[] = [];
  for (const j of jobs) {
    const k = j.company.toLowerCase();
    if ((per.get(k) ?? 0) >= 2) continue;
    per.set(k, (per.get(k) ?? 0) + 1);
    out.push(j);
    if (out.length === n) break;
  }
  return out;
}

const cache = new Map<string, { at: number; result: PartnerResult }>();
export const cacheKey = (q: PartnerQuery, country: string) => [country, q.q.toLowerCase().replace(/\s+/g, " ").trim(), q.loc.toLowerCase().replace(/\s+/g, " ").trim()].join("|");
/** For tests. */
export const clearPartnerCache = () => cache.clear();

/** Partner roles for a search: from the cache, or one partner request within the day's allowance. Never throws. */
export async function partnerJobs(q: PartnerQuery, who: Visitor, fetcher: Fetcher = fetch, now = new Date()): Promise<PartnerResult> {
  const pick = partnerFor(q);
  if (!pick) return { via: null, jobs: [] };
  const key = cacheKey(q, pick.country);
  const hit = cache.get(key);
  if (hit && now.getTime() - hit.at < CACHE_MS) return hit.result;
  try {
    if (!(await takeBudget(pick.via, pick.via === "jooble" ? JOOBLE_DAILY : CAREERJET_DAILY, now))) return { via: pick.via, jobs: [] };
    const jobs = pick.via === "jooble" ? await jooble(q, fetcher) : await careerjet(q, pick.country, who, fetcher);
    const result = { via: pick.via, jobs: varied(jobs) };
    if (cache.size >= 1_000) cache.delete(cache.keys().next().value as string);
    cache.set(key, { at: now.getTime(), result });
    return result;
  } catch (e) {
    console.error(`[partners] ${pick.via} failed`, e instanceof Error ? e.message.slice(0, 160) : "error");
    return { via: pick.via, jobs: [] };
  }
}

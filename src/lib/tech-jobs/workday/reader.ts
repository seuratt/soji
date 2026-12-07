import { countriesFromNames, mergeCountries } from "@/lib/cv/market/eligibility";
import { parseLocation } from "@/lib/geo/parse-location";
import { asArray, isRecord, str } from "@/lib/cv/market/text";
import { htmlToStructuredText } from "../text";
import { WORKDAY_NAMES } from "./names";

/**
 * Workday reader for Tech & Startups (analysis: Estrategia Social/boards-ats-2026-11-26/ANALISE_WORKDAY_2026-11-26.md).
 * Workday's public career-site API ("cxs", the one the career pages themselves call) gives a list without descriptions,
 * 20 roles per request, and one detail request per role. So the list is read often (every 2 days) and the detail only once
 * per new role, plus once to confirm a role that left the list. All requests go through `Fetch` (throttled per host).
 */
export type Fetch = (url: string, init?: { method?: "GET" | "POST"; body?: unknown }) => Promise<{ status: number; json: unknown }>;

export type WorkdaySite = { tenant: string; wd: string; site: string; key: string; host: string };

export function parseSite(entry: string): WorkdaySite {
  const [tenant, wd, site] = entry.split("|");
  return { tenant, wd, site, key: `${tenant}/${site}`, host: `${tenant}.${wd}.myworkdayjobs.com` };
}

const api = (s: WorkdaySite) => `https://${s.host}/wday/cxs/${s.tenant}/${s.site}`;

// ── robots.txt ───────────────────────────────────────────────────────────────────────────────────────────────────────
/** Allow/Disallow rules of the group(s) for "*". */
export function robotsRules(txt: string): { allow: boolean; path: string }[] {
  const groups: { agents: string[]; rules: { allow: boolean; path: string }[] }[] = [];
  let cur: (typeof groups)[number] | null = null;
  let lastWasAgent = false;
  for (const raw of txt.split(/\r?\n/)) {
    const line = raw.replace(/#.*/, "").trim();
    const i = line.indexOf(":");
    if (!line || i < 0) continue;
    const k = line.slice(0, i).trim().toLowerCase();
    const v = line.slice(i + 1).trim();
    if (k === "user-agent") {
      if (!lastWasAgent || !cur) { cur = { agents: [], rules: [] }; groups.push(cur); }
      cur.agents.push(v.toLowerCase());
      lastWasAgent = true;
      continue;
    }
    lastWasAgent = false;
    if (cur && (k === "allow" || k === "disallow")) cur.rules.push({ allow: k === "allow", path: v });
  }
  return groups.filter((g) => g.agents.includes("*")).flatMap((g) => g.rules);
}

const ruleRe = (p: string) => new RegExp("^" + p.replace(/[.+?^${}()|[\]\\]/g, "\\$&").replace(/\*/g, ".*").replace(/\\\$$/, "$"));

/** Longest matching rule wins; Allow wins a tie (RFC 9309). */
export function robotsAllows(rules: { allow: boolean; path: string }[], path: string): boolean {
  let best: { allow: boolean; path: string } | null = null;
  for (const r of rules) {
    if (!r.path || !ruleRe(r.path).test(path)) continue;
    if (!best || r.path.length > best.path.length || (r.path.length === best.path.length && r.allow)) best = r;
  }
  return !best || best.allow;
}

/** A site may be read only when robots.txt allows its career pages and the API path for every crawler. */
export function siteAllowed(robotsTxt: string, s: WorkdaySite): boolean {
  const rules = robotsRules(robotsTxt);
  return robotsAllows(rules, `/${s.site}/job/x`) && robotsAllows(rules, `/wday/cxs/${s.tenant}/${s.site}/jobs`);
}

// ── List ─────────────────────────────────────────────────────────────────────────────────────────────────────────────
const REMOTE_VALUE = /^(fully |100% )?remote|virtual|work from home|telecommut|home.?based/i;
const NOT_REMOTE_VALUE = /not eligible|hybrid|on.?site|office|field/i;

/**
 * The "remote" values of every facet, by facet parameter. Values of one parameter combine with OR; different parameters
 * combine with AND, so each parameter is read on its own and the results are joined.
 */
export function remoteFacets(facets: unknown): Record<string, string[]> {
  const out: Record<string, string[]> = {};
  const walk = (f: unknown, param: string) => {
    if (!isRecord(f)) return;
    for (const v of asArray(f.values)) {
      if (!isRecord(v)) continue;
      if (Array.isArray(v.values)) { walk(v, str(v.facetParameter) || param); continue; }
      const d = str(v.descriptor);
      if (REMOTE_VALUE.test(d) && !NOT_REMOTE_VALUE.test(d) && str(v.id)) (out[param] ??= []).push(str(v.id));
    }
  };
  for (const f of asArray(facets)) if (isRecord(f)) walk(f, str(f.facetParameter));
  return out;
}

export type Listed = { path: string; title: string };
export type ListResult = { ok: true; total: number; postings: Listed[] } | { ok: false; reason: string };

const PAGE = 20; // Workday refuses a bigger page (HTTP 400).
const MAX_PER_PARAM = 5000;

/**
 * Every remote role on a site. ok only when every page answered and each facet gave as many roles as its total said, so a
 * partial read never closes anything.
 */
export async function listRemote(s: WorkdaySite, fetch: Fetch): Promise<ListResult> {
  const url = `${api(s)}/jobs`;
  const first = await fetch(url, { method: "POST", body: { appliedFacets: {}, limit: PAGE, offset: 0, searchText: "" } });
  if (first.status !== 200 || !isRecord(first.json)) return { ok: false, reason: `list ${first.status}` };
  const facets = remoteFacets(first.json.facets);
  const byPath = new Map<string, Listed>();
  let total = 0;
  for (const [param, ids] of Object.entries(facets)) {
    let offset = 0;
    let expected = Infinity;
    let got = 0;
    while (offset < expected && offset < MAX_PER_PARAM) {
      const res = await fetch(url, { method: "POST", body: { appliedFacets: { [param]: ids }, limit: PAGE, offset, searchText: "" } });
      if (res.status !== 200 || !isRecord(res.json)) return { ok: false, reason: `page ${res.status}` };
      // Workday only gives the total on the first page of a query.
      if (offset === 0) expected = Number(res.json.total ?? 0);
      const items = asArray(res.json.jobPostings);
      if (!items.length) break;
      for (const it of items) {
        if (!isRecord(it) || !str(it.externalPath)) continue;
        got++;
        byPath.set(str(it.externalPath), { path: str(it.externalPath), title: str(it.title) });
      }
      offset += PAGE;
    }
    if (got < Math.min(expected, MAX_PER_PARAM)) return { ok: false, reason: `short ${got}/${expected}` };
    total += expected;
  }
  return { ok: true, total, postings: [...byPath.values()] };
}

// ── Full list (every work mode), resumable ──────────────────────────────────────────────────────────────────────────
/** Workday never reports more than this many roles for one query (seen 2026-11-27: total 2000 on a site with 2177). */
export const LIST_CAP = 2000;

type FacetValue = { id: string; count: number };

/** Every facet's values with their counts, by facet parameter (nested groups such as locationMainGroup flattened). */
export function facetValues(facets: unknown): Map<string, FacetValue[]> {
  const out = new Map<string, FacetValue[]>();
  const walk = (f: unknown, param: string) => {
    if (!isRecord(f)) return;
    for (const v of asArray(f.values)) {
      if (!isRecord(v)) continue;
      if (Array.isArray(v.values)) { walk(v, str(v.facetParameter) || param); continue; }
      const id = str(v.id);
      const count = Number(v.count ?? 0);
      if (id && count > 0) (out.get(param) ?? out.set(param, []).get(param)!).push({ id, count });
    }
  };
  for (const f of asArray(facets)) if (isRecord(f)) walk(f, str(f.facetParameter));
  return out;
}

/** Facets that split a big site into parts under the cap, best first (job family, then country). */
const SPLIT_PREFERENCE = ["jobFamilyGroup", "locationCountry", "jobFamily", "Location_Country", "locations", "timeType", "workerSubType"];

/** One request of a full list read: the facets applied and the offset. */
export type ListUnit = { facets: Record<string, string[]>; offset: number };

/**
 * The requests that read a site's whole list, in a fixed order so a read can stop after any unit and continue later.
 * Under the cap: plain pages. Over it: one facet's values (each under the cap), paged; a value still over the cap is split again
 * by a second facet (counts from the facet list are estimates, so the read itself checks how many roles it got).
 */
export function listUnits(total: number, facets: Map<string, FacetValue[]>): ListUnit[] {
  const pages = (applied: Record<string, string[]>, n: number) => Array.from({ length: Math.ceil(Math.min(n, LIST_CAP) / PAGE) }, (_, i) => ({ facets: applied, offset: i * PAGE }));
  // Capped: the total hit the cap, or a facet each role has once (job family, time type) adds up to more roles than the total
  // (ABB 2026-11-27: total 2000, job families 2177).
  const sum = (p: string) => (facets.get(p) ?? []).reduce((n, v) => n + v.count, 0);
  const capped = total >= LIST_CAP || ["jobFamilyGroup", "timeType", "workerSubType"].some((p) => sum(p) > total);
  if (!capped) return pages({}, total);
  const params = [...facets.keys()].sort((a, b) => {
    const ia = SPLIT_PREFERENCE.indexOf(a), ib = SPLIT_PREFERENCE.indexOf(b);
    return (ia < 0 ? 99 : ia) - (ib < 0 ? 99 : ib);
  });
  const fits = params.find((p) => Math.max(...facets.get(p)!.map((v) => v.count)) < LIST_CAP && facets.get(p)!.reduce((n, v) => n + v.count, 0) >= total);
  if (fits) return facets.get(fits)!.flatMap((v) => pages({ [fits]: [v.id] }, v.count));
  const first = params.find((p) => facets.get(p)!.reduce((n, v) => n + v.count, 0) >= total) ?? params[0];
  if (!first) return pages({}, total);
  const second = params.find((p) => p !== first && Math.max(...facets.get(p)!.map((v) => v.count)) < LIST_CAP);
  return facets.get(first)!.flatMap((v) => v.count < LIST_CAP || !second
    ? pages({ [first]: [v.id] }, v.count)
    // Over the cap: every value of the second facet inside it (estimated with the second facet's site-wide counts).
    : facets.get(second)!.flatMap((w) => pages({ [first]: [v.id], [second]: [w.id] }, Math.min(w.count, v.count))));
}

/** The first page of a site with no facet applied: the total (capped) and the facets used to plan the read. */
export async function listHead(s: WorkdaySite, fetch: Fetch): Promise<{ ok: true; total: number; facets: Map<string, FacetValue[]> } | { ok: false; reason: string }> {
  const r = await fetch(`${api(s)}/jobs`, { method: "POST", body: { appliedFacets: {}, limit: PAGE, offset: 0, searchText: "" } });
  if (r.status !== 200 || !isRecord(r.json)) return { ok: false, reason: `list ${r.status}` };
  return { ok: true, total: Number(r.json.total ?? 0), facets: facetValues(r.json.facets) };
}

/** One unit of a full list read. null when the request failed. */
export async function readUnit(s: WorkdaySite, u: ListUnit, fetch: Fetch): Promise<Listed[] | null> {
  const r = await fetch(`${api(s)}/jobs`, { method: "POST", body: { appliedFacets: u.facets, limit: PAGE, offset: u.offset, searchText: "" } });
  if (r.status !== 200 || !isRecord(r.json)) return null;
  return asArray(r.json.jobPostings).flatMap((it) => (isRecord(it) && str(it.externalPath) ? [{ path: str(it.externalPath), title: str(it.title) }] : []));
}

// ── Detail ───────────────────────────────────────────────────────────────────────────────────────────────────────────
export type WorkdayRole = {
  externalId: string; company: string; title: string; location: string; locations: string[]; countries: string[] | "worldwide";
  url: string; postedAt: string | null; description: string; remote: boolean; workMode: "remote" | "hybrid" | "onsite";
};
export type DetailResult = { kind: "open"; role: WorkdayRole } | { kind: "gone" } | { kind: "error"; status: number };

const US_STATES = new Set("AL AK AZ AR CA CO CT DE FL GA HI ID IL IN IA KS KY LA ME MD MA MI MN MS MO MT NE NV NH NJ NM NY NC ND OH OK OR PA RI SC SD TN TX UT VT VA WA WV WI WY DC PR".split(" "));
const REMOTE_WORDS = /\b(fully\s+)?remote\b|\bvirtual\b|work from home|\bwfh\b|home.?based|telecommut\w*/gi;

/**
 * Countries of one Workday location line. "Remote-MO" and "Remote, PA" are US states (the generic parser would read MO as
 * Macau and PA as Panama), so a bare 2-letter state code next to "Remote" counts as the US.
 */
export function workdayLocationCountries(loc: string, reqCode = ""): string[] | "worldwide" {
  const rest = loc.replace(REMOTE_WORDS, " ").replace(/[^A-Za-z]+/g, " ").trim();
  if (/^[A-Z]{2}$/.test(rest) && US_STATES.has(rest) && (!reqCode || reqCode === "US")) return ["US"];
  if (/^(US|USA)\s+[A-Z]{2}$/.test(rest)) return ["US"];
  return parseLocation(loc, { hint: reqCode, hintTrust: "ats" }).countries;
}

/** Work mode from Workday's remoteType ("Remote", "Hybrid", "On Site", "Remote Type - Not eligible"…) or, without one, the locations. */
export function workModeOf(remoteType: string, locations: string[]): "remote" | "hybrid" | "onsite" {
  if (/hybrid/i.test(remoteType)) return "hybrid";
  if (remoteType) return isRemote(remoteType, locations) ? "remote" : "onsite";
  if (locations.some((l) => /hybrid/i.test(l))) return "hybrid";
  return isRemote("", locations) ? "remote" : "onsite";
}

const isRemote = (remoteType: string, locations: string[]) => {
  if (remoteType) return /remote|virtual|work from home/i.test(remoteType) && !NOT_REMOTE_VALUE.test(remoteType);
  return locations.some((l) => /remote|virtual|work from home|home.?based/i.test(l));
};

/** "Centene Management Company LLC" → "Centene Management Company". */
/**
 * A Workday organisation name without a leading US tax id (EIN, exactly "NN-NNNNNNN"), optionally followed by the separator
 * the tenant uses: "94-1687665 Bank of America, National Association", "13-5674085 - Merrill Lynch". APP-553 L3, round 2 N3:
 * nothing else is cut, so names that start with digits stay whole ("3M Company", "C3 AI", "2U Inc", "3D Systems", "1Password",
 * "37signals", "7-Eleven", "23andMe"). scripts/world-clean-company.ts repairs rows stored before.
 */
export const stripOrgCode = (org: string) => org.replace(/^\d{2}-\d{7}(?!\d)\s*(?:[-–:|]\s*)?(?=\S)/, "").trim();

export function cleanCompany(name: string, tenant: string): string {
  const n = name.replace(/[,.]?\s+(LLC|L\.L\.C\.|Inc\.?|Incorporated|Corp\.?|Corporation|Ltd\.?|Limited|PLC|plc|GmbH|AG|S\.A\.|SA|B\.V\.|BV|LP|L\.P\.|Co\.)$/i, "").trim();
  return n || tenant.replace(/^./, (c) => c.toUpperCase());
}

export async function readDetail(s: WorkdaySite, path: string, fetch: Fetch): Promise<DetailResult> {
  const res = await fetch(`${api(s)}${path}`);
  // A role taken down answers 404, or 403 "permission denied" (errorCode S22) on some tenants (seen 2026-11-26).
  if (res.status === 404 || res.status === 410) return { kind: "gone" };
  if (res.status === 403 && isRecord(res.json) && (str(res.json.errorCode) === "S22" || /permission denied/i.test(str(res.json.message)))) return { kind: "gone" };
  if (res.status !== 200 || !isRecord(res.json) || !isRecord(res.json.jobPostingInfo)) return { kind: "error", status: res.status };
  const i = res.json.jobPostingInfo;
  if (i.posted === false || i.canApply === false) return { kind: "gone" };
  const org = isRecord(res.json.hiringOrganization) ? str(res.json.hiringOrganization.name) : "";
  const locations = [str(i.location), ...asArray(i.additionalLocations).map(str)].filter(Boolean);
  const countryName = isRecord(i.country) ? str(i.country.descriptor) : "";
  const alpha2 = isRecord(i.jobRequisitionLocation) && isRecord(i.jobRequisitionLocation.country) ? str(i.jobRequisitionLocation.country.alpha2Code) : "";
  // The requisition's country is trusted for the first location unless its text names another country ("Homeworker - USA"
  // on a Canadian requisition); every other location is read on its own (AUDITORIA_LOCALIZACAO_WORLDWIDE_2026-12-05 I).
  const named = countryName ? countriesFromNames([countryName]) : [];
  const reqCode = alpha2 ? alpha2.toUpperCase() : Array.isArray(named) && named.length === 1 ? named[0] : "";
  const first = locations[0] ? workdayLocationCountries(locations[0], reqCode) : reqCode ? [reqCode] : [];
  const countries = mergeCountries([first, ...locations.slice(1).map((l) => workdayLocationCountries(l))]);
  const reqId = str(i.jobReqId) || str(i.id);
  const url = str(i.externalUrl) || `https://${s.host}/${s.site}${path}`;
  return {
    kind: "open",
    role: {
      externalId: `workday:${s.tenant.toLowerCase()}:${reqId}`.slice(0, 191),
      company: WORKDAY_NAMES[s.tenant.toLowerCase()] ?? cleanCompany(stripOrgCode(org), s.tenant),
      title: str(i.title),
      location: locations.length <= 1 ? locations[0] ?? "Remote" : `${locations[0]} +${locations.length - 1}`,
      locations,
      countries,
      url: /^https:\/\//.test(url) ? url : `https://${s.host}/${s.site}${path}`,
      postedAt: /^\d{4}-\d{2}-\d{2}/.test(str(i.startDate)) ? `${str(i.startDate).slice(0, 10)}T12:00:00.000Z` : null,
      description: htmlToStructuredText(i.jobDescription),
      remote: isRemote(str(i.remoteType), locations),
      workMode: workModeOf(str(i.remoteType), locations),
    },
  };
}

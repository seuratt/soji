import { parseLocation } from "@/lib/geo/parse-location";
import { asArray, decodeEntities, isRecord, str, toIso } from "@/lib/cv/market/text";
import type { MarketJob, Workplace } from "@/lib/cv/market/types";
import { makeJob } from "@/lib/cv/market/sources/build";
import { companyFrom, type Load, type Read } from "@/lib/tech-jobs/sources/extra";

/**
 * Worldwide Jobs readers for boards whose list has no full ad (BambooHR, SmartRecruiters, Paylocity, Breezy) plus Workable's
 * per-company widget (full ads in one request). For list-only boards the full ad is read only for roles we do not hold yet
 * (ctx.known), at most ctx.detailCap per board and run; roles we already hold come back in `seen`, so they stay open without
 * a request each. Used by scripts/world-ats-run.ts on the world VPS. Every reader throws when the board cannot be read.
 */
export type Ctx = { known: Set<string>; name?: string; detailCap?: number };
export type DetailRead = Read & { seen: string[] };
type Base = { id: string; title: string; url: string; location: string; workplace: Workplace; countries: string[] | "worldwide"; postedAt: string | null; company: string; applyUrl?: string; tags?: string[] };

const COUNTRY3: Record<string, string> = { USA: "US", GBR: "GB", CAN: "CA", AUS: "AU", DEU: "DE", FRA: "FR", IRL: "IE", NLD: "NL", MEX: "MX", IND: "IN" };
const cc = (raw: unknown) => { const s = str(raw).trim().toUpperCase(); return /^[A-Z]{2}$/.test(s) ? s : COUNTRY3[s] ?? ""; };
/**
 * Countries of a role: the board's own country code first (SmartRecruiters loc.country, Paylocity Country, Breezy country.id),
 * the text only when it names another country or the board gives none (AUDITORIA_LOCALIZACAO_WORLDWIDE_2026-12-05 P0.1).
 */
const placeCountries = (location: string, code: string): string[] | "worldwide" => parseLocation(location, { hint: code, hintTrust: "ats" }).countries;

/** The JobPosting JSON-LD of an ad page (description HTML and employer), or null. */
export function jobPostingOf(html: string): { description: string; company: string; datePosted: string | null } | null {
  for (const m of html.matchAll(/<script[^>]*application\/ld\+json[^>]*>([\s\S]*?)<\/script>/gi)) {
    let d: unknown;
    try { d = JSON.parse(m[1].trim()); } catch { continue; }
    for (const x of Array.isArray(d) ? d : isRecord(d) && Array.isArray(d["@graph"]) ? d["@graph"] : [d]) {
      if (isRecord(x) && x["@type"] === "JobPosting") {
        return { description: decodeEntities(str(x.description)), company: isRecord(x.hiringOrganization) ? str(x.hiringOrganization.name) : "", datePosted: toIso(x.datePosted) };
      }
    }
  }
  return null;
}

/** Shared tail of the list-only readers: full ad for new roles (capped), the rest reported as seen. */
async function withDetails(ats: string, board: string, ctx: Ctx, list: Base[], detail: (b: Base) => Promise<{ html: string; company?: string } | null>): Promise<DetailRead> {
  const jobs: MarketJob[] = [];
  const html = new Map<string, string>();
  const seen: string[] = [];
  let budget = ctx.detailCap ?? 300;
  for (const b of list) {
    const full = `${ats}:${board}:${b.id}`;
    if (ctx.known.has(full)) { seen.push(full); continue; }
    if (budget <= 0) continue;
    budget--;
    let d: Awaited<ReturnType<typeof detail>> = null;
    try { d = await detail(b); } catch { d = null; }
    if (!d || !d.html.trim()) continue;
    const company = d.company || b.company;
    const job = makeJob({ source: ats, externalId: `${board}:${b.id}`, title: b.title, company, url: b.url, applyUrl: b.applyUrl, location: b.location,
      remote: b.workplace === "remote", workplace: b.workplace, countries: b.countries, postedAt: b.postedAt, descriptionHtml: d.html, tags: b.tags, attribution: { name: company, url: b.url } });
    if (!job) continue;
    jobs.push(job);
    html.set(`${board}:${b.id}`, d.html);
  }
  return { jobs, html, seen };
}

// ── Workable: per-company widget with full ads (apply.workable.com, separate from the jobs.workable.com search API) ────────
export async function readWorkableAccount(board: string, load: Load): Promise<DetailRead> {
  const d = await load(`https://apply.workable.com/api/v1/widget/accounts/${board}?details=true`);
  if (!isRecord(d) || !Array.isArray(d.jobs)) throw new Error("not a Workable account");
  const company = str(d.name) || companyFrom(board);
  const html = new Map<string, string>();
  const jobs = asArray(d.jobs).flatMap((j): MarketJob[] => {
    if (!isRecord(j)) return [];
    const id = str(j.shortcode);
    const locs = asArray(j.locations).filter(isRecord);
    const location = (locs.length ? locs.map((l) => [str(l.city), str(l.region), str(l.country)].filter(Boolean).join(", ")) : [[str(j.city), str(j.state), str(j.country)].filter(Boolean).join(", ")]).filter(Boolean).join("; ");
    const codes = [...new Set(locs.map((l) => cc(l.countryCode)).filter(Boolean))];
    const remote = String(j.telecommuting).toLowerCase() === "true";
    const body = str(j.description);
    const url = str(j.url) || str(j.shortlink);
    const job = makeJob({ source: "workable", externalId: `${board}:${id}`, title: str(j.title), company, url, applyUrl: str(j.application_url) || undefined, location,
      remote, workplace: remote ? "remote" : "onsite", countries: codes.length ? codes : placeCountries(location, ""), postedAt: toIso(j.published_on) ?? toIso(j.created_at),
      descriptionHtml: body, tags: [str(j.department)].filter(Boolean), attribution: { name: company, url } });
    if (!job || !body) return [];
    html.set(`${board}:${id}`, body);
    return [job];
  });
  return { jobs, html, seen: [] };
}

// ── BambooHR: /careers/list, full ad from /careers/<id>/detail ─────────────────────────────────────────────────────────
export async function readBamboo(board: string, load: Load, ctx: Ctx): Promise<DetailRead> {
  const d = await load(`https://${board}.bamboohr.com/careers/list`);
  if (!isRecord(d) || !Array.isArray(d.result)) throw new Error("not a BambooHR list");
  const company = ctx.name || companyFrom(board);
  const list: Base[] = asArray(d.result).filter(isRecord).map((j) => {
    const loc = isRecord(j.location) ? j.location : {};
    const ats = isRecord(j.atsLocation) ? j.atsLocation : {};
    const location = [str(loc.city) || str(ats.city), str(loc.state) || str(ats.state) || str(ats.province), str(ats.country)].filter(Boolean).join(", ");
    const type = str(j.locationType);
    const workplace: Workplace = j.isRemote === true || type === "1" ? "remote" : type === "2" ? "hybrid" : "onsite";
    return { id: str(j.id), title: str(j.jobOpeningName).trim(), url: `https://${board}.bamboohr.com/careers/${str(j.id)}`, location, workplace,
      countries: placeCountries(location, ""), postedAt: null, company, tags: [str(j.departmentLabel)].filter(Boolean) };
  });
  return withDetails("bamboohr", board, ctx, list, async (b) => {
    const r = await load(`https://${board}.bamboohr.com/careers/${b.id}/detail`);
    const o = isRecord(r) && isRecord(r.result) && isRecord(r.result.jobOpening) ? r.result.jobOpening : null;
    return o ? { html: str(o.description) } : null;
  });
}

// ── SmartRecruiters: postings list (work mode flags), full ad from the posting ─────────────────────────────────────────
export async function readSmartRecruitersAll(board: string, load: Load, ctx: Ctx): Promise<DetailRead> {
  const list: Base[] = [];
  for (let page = 0; page < 10; page++) {
    const d = await load(`https://api.smartrecruiters.com/v1/companies/${board}/postings?limit=100&offset=${page * 100}`);
    if (!isRecord(d) || !Array.isArray(d.content)) throw new Error("not a SmartRecruiters list");
    for (const p of asArray(d.content).filter(isRecord)) {
      const loc = isRecord(p.location) ? p.location : {};
      const location = str(loc.fullLocation).replace(/,\s*,/g, ",");
      const workplace: Workplace = loc.remote === true || loc.fullyRemote === true ? "remote" : loc.hybrid === true ? "hybrid" : "onsite";
      const company = isRecord(p.company) ? str(p.company.name) : "";
      list.push({ id: str(p.id), title: str(p.name), url: `https://jobs.smartrecruiters.com/${board}/${str(p.id)}`, location, workplace,
        countries: placeCountries(location, cc(loc.country)), postedAt: toIso(p.releasedDate), company: company || ctx.name || companyFrom(board),
        tags: [isRecord(p.function) ? str(p.function.label) : ""].filter(Boolean) });
    }
    if (asArray(d.content).length < 100) break;
  }
  return withDetails("smartrecruiters", board, ctx, list, async (b) => {
    const r = await load(`https://api.smartrecruiters.com/v1/companies/${board}/postings/${b.id}`);
    if (!isRecord(r) || !isRecord(r.jobAd)) return null;
    const s = isRecord(r.jobAd.sections) ? r.jobAd.sections : {};
    const part = (k: string) => (isRecord(s[k]) ? str((s[k] as Record<string, unknown>).text) : "");
    const body = [part("jobDescription"), part("qualifications") && `<h3>Qualifications</h3>${part("qualifications")}`, part("additionalInformation"), part("companyDescription") && `<h3>About the company</h3>${part("companyDescription")}`].filter(Boolean).join("\n");
    if (str(r.postingUrl)) b.url = str(r.postingUrl);
    if (str(r.applyUrl)) b.applyUrl = str(r.applyUrl);
    return { html: body };
  });
}

// ── Paylocity: job list in the board page's window.pageData, full ad from the ad page's JSON-LD ────────────────────────
export async function readPaylocity(board: string, load: Load, ctx: Ctx): Promise<DetailRead> {
  const page = String(await load(`https://recruiting.paylocity.com/Recruiting/Jobs/All/${board}`, "text"));
  const m = /window\.pageData\s*=\s*(\{[\s\S]*?\});\s*\n/.exec(page);
  if (!m) throw new Error("not a Paylocity board");
  const data = JSON.parse(m[1]) as Record<string, unknown>;
  const company = str(data.ModuleTitle) || ctx.name || "";
  const list: Base[] = asArray(data.Jobs).filter(isRecord).filter((j) => j.IsInternal !== true).map((j) => {
    const loc = isRecord(j.JobLocation) ? j.JobLocation : {};
    const location = [str(loc.City), str(loc.State), cc(loc.Country) || str(loc.Country)].filter(Boolean).join(", ") || str(j.LocationName);
    const id = str(j.JobId);
    return { id, title: str(j.JobTitle), url: `https://recruiting.paylocity.com/Recruiting/Jobs/Details/${id}`, location,
      workplace: j.IsRemote === true ? "remote" : "onsite", countries: placeCountries(location, cc(loc.Country)), postedAt: toIso(j.PublishedDate), company,
      tags: [str(j.HiringDepartment)].filter(Boolean) };
  });
  return withDetails("paylocity", board, ctx, list, async (b) => {
    const ld = jobPostingOf(String(await load(b.url, "text")));
    return ld ? { html: ld.description, company: ld.company || undefined } : null;
  });
}

// ── Breezy: /json list, full ad from the ad page's JSON-LD ─────────────────────────────────────────────────────────────
export async function readBreezy(board: string, load: Load, ctx: Ctx): Promise<DetailRead> {
  const d = await load(`https://${board}.breezy.hr/json`);
  if (!Array.isArray(d)) throw new Error("not a Breezy list");
  const list: Base[] = d.filter(isRecord).map((j) => {
    const loc = isRecord(j.location) ? j.location : {};
    const country = isRecord(loc.country) ? loc.country : {};
    const location = [str(loc.city), isRecord(loc.state) ? str(loc.state.name) : "", str(country.name)].filter(Boolean).join(", ") || str(loc.name);
    const company = isRecord(j.company) ? str(j.company.name) : "";
    return { id: str(j.id), title: str(j.name), url: str(j.url), location, workplace: loc.is_remote === true ? "remote" : "onsite",
      countries: placeCountries(location, cc(country.id)), postedAt: toIso(j.published_date), company: company || ctx.name || companyFrom(board),
      tags: [isRecord(j.department) ? str(j.department.name) : str(j.department)].filter(Boolean) };
  });
  return withDetails("breezy", board, ctx, list, async (b) => {
    const ld = jobPostingOf(String(await load(b.url, "text")));
    return ld ? { html: ld.description, company: ld.company || undefined } : null;
  });
}

export const DETAIL_READERS = {
  workable: (b: string, load: Load) => readWorkableAccount(b, load),
  bamboohr: readBamboo,
  smartrecruiters: readSmartRecruitersAll,
  paylocity: readPaylocity,
  breezy: readBreezy,
} satisfies Record<string, (b: string, load: Load, ctx: Ctx) => Promise<DetailRead>>;

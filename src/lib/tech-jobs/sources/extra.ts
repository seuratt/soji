import { countriesFromLocation, mergeCountries } from "@/lib/cv/market/eligibility";
import { asArray, decodeEntities, isRecord, str, toIso } from "@/lib/cv/market/text";
import type { MarketJob } from "@/lib/cv/market/types";
import { makeJob } from "@/lib/cv/market/sources/build";

/**
 * Employer job boards beyond Greenhouse/Lever/Ashby, strong in Europe (Pedro, 2026-11-25): Personio (public XML feed per
 * company), Recruitee (public careers-site API per company), SmartRecruiters (public postings per company). Same rules as the
 * other sources (spec §16): employer's own posting, link back, 1 request per second per host, remote roles only.
 * Each reader returns the jobs and the full posting HTML by `${board}:${id}`.
 */
export type Read = { jobs: MarketJob[]; html: Map<string, string> };
export type Load = (url: string, as?: "json" | "text") => Promise<unknown>;

const REMOTE = /\bremote\b|home ?office|work from home|anywhere|fully distributed|telearbeit|teletrabajo|remoto|t[ée]l[ée]travail/i;

// ── Personio ──────────────────────────────────────────────────────────────────────────────────────────────────────────
const tag = (xml: string, name: string) => {
  const m = new RegExp(`<${name}>([\\s\\S]*?)</${name}>`).exec(xml);
  return m ? m[1].replace(/^\s*<!\[CDATA\[|\]\]>\s*$/g, "").trim() : "";
};
const all = (xml: string, name: string) => [...xml.matchAll(new RegExp(`<${name}>([\\s\\S]*?)</${name}>`, "g"))].map((m) => m[1]);

export function parsePersonio(board: string, xml: string): Read {
  const html = new Map<string, string>();
  const jobs = all(xml, "position").flatMap((p): MarketJob[] => {
    const id = tag(p, "id");
    const title = decodeEntities(tag(p, "name"));
    const offices = [tag(p, "office"), ...all(p, "additionalOffices").flatMap((a) => all(a, "office"))].map((o) => decodeEntities(o.replace(/<[^>]+>/g, "")).trim()).filter(Boolean);
    const location = offices.join(", ");
    if (!REMOTE.test(`${location} ${title}`)) return [];
    const body = all(p, "jobDescription").map((d) => `<h3>${decodeEntities(tag(d, "name"))}</h3>${tag(d, "value")}`).join("\n");
    const placeCountries = offices.filter((o) => !REMOTE.test(o)).map((o) => countriesFromLocation(o));
    const fromRemote = countriesFromLocation(location);
    const countries = Array.isArray(fromRemote) && fromRemote.length ? fromRemote : fromRemote === "worldwide" ? "worldwide" : mergeCountries(placeCountries.filter((c) => c !== "worldwide"));
    const url = `https://${board}.jobs.personio.de/job/${id}`;
    const job = makeJob({ source: "personio", externalId: `${board}:${id}`, title, company: companyFrom(board), url, location: location || "Remote",
      remote: true, workplace: "remote", countries, postedAt: toIso(tag(p, "createdAt")), descriptionHtml: body,
      tags: [decodeEntities(tag(p, "department"))].filter(Boolean), attribution: { name: companyFrom(board), url } });
    if (!job) return [];
    html.set(`${board}:${id}`, body);
    return [job];
  });
  return { jobs, html };
}

// ── Recruitee ─────────────────────────────────────────────────────────────────────────────────────────────────────────
export function parseRecruitee(board: string, data: unknown): Read {
  const html = new Map<string, string>();
  const jobs = (isRecord(data) ? asArray(data.offers) : []).flatMap((o): MarketJob[] => {
    if (!isRecord(o) || o.status === "closed") return [];
    const title = str(o.title);
    const location = str(o.location) || [str(o.city), str(o.country)].filter(Boolean).join(", ");
    if (o.remote !== true && !REMOTE.test(`${location} ${title}`)) return [];
    const id = str(o.id);
    const body = `${str(o.description)}\n${str(o.requirements) ? `<h3>Requirements</h3>${str(o.requirements)}` : ""}`;
    const cc = str(o.country_code).toUpperCase();
    const text = countriesFromLocation(location);
    const countries = /anywhere|worldwide/i.test(location) ? "worldwide" : Array.isArray(text) && text.length ? text : cc ? [cc] : [];
    const company = str(o.company_name) || companyFrom(board);
    const url = str(o.careers_url);
    const job = makeJob({ source: "recruitee", externalId: `${board}:${id}`, title, company, url, applyUrl: str(o.careers_apply_url) || undefined,
      location: location || "Remote", remote: true, workplace: "remote", countries, postedAt: toIso(o.published_at) ?? toIso(o.created_at),
      descriptionHtml: body, tags: [str(o.department)].filter(Boolean), attribution: { name: company, url } });
    if (!job) return [];
    html.set(`${board}:${id}`, body);
    return [job];
  });
  return { jobs, html };
}

// ── SmartRecruiters ───────────────────────────────────────────────────────────────────────────────────────────────────
const SR_MAX_PAGES = 5;

/** Lists the company's postings (up to 500), keeps the remote ones and reads each one's full ad. */
export async function readSmartRecruiters(board: string, load: Load): Promise<Read> {
  const html = new Map<string, string>();
  const remote: Record<string, unknown>[] = [];
  for (let page = 0; page < SR_MAX_PAGES; page++) {
    const data = await load(`https://api.smartrecruiters.com/v1/companies/${board}/postings?limit=100&offset=${page * 100}`);
    const content = isRecord(data) ? asArray(data.content) : [];
    for (const p of content) if (isRecord(p) && isRecord(p.location) && (p.location.remote === true || p.location.fullyRemote === true)) remote.push(p);
    if (content.length < 100) break;
  }
  const jobs: MarketJob[] = [];
  for (const p of remote) {
    const id = str(p.id);
    let detail: unknown;
    try { detail = await load(`https://api.smartrecruiters.com/v1/companies/${board}/postings/${id}`); } catch { continue; }
    if (!isRecord(detail) || !isRecord(detail.jobAd)) continue;
    const sections = isRecord(detail.jobAd.sections) ? detail.jobAd.sections : {};
    const part = (k: string) => (isRecord(sections[k]) ? str((sections[k] as Record<string, unknown>).text) : "");
    const body = [part("jobDescription"), part("qualifications") && `<h3>Qualifications</h3>${part("qualifications")}`, part("additionalInformation"), part("companyDescription") && `<h3>About the company</h3>${part("companyDescription")}`].filter(Boolean).join("\n");
    const loc = p.location as Record<string, unknown>;
    const location = str(loc.fullLocation).replace(/,\s*,/g, ",") || "Remote";
    const cc = str(loc.country).toUpperCase();
    const company = isRecord(p.company) ? str(p.company.name) || board : board;
    const url = str(detail.postingUrl) || `https://jobs.smartrecruiters.com/${board}/${id}`;
    const job = makeJob({ source: "smartrecruiters", externalId: `${board}:${id}`, title: str(p.name), company, url, applyUrl: str(detail.applyUrl) || undefined,
      location, remote: true, workplace: "remote", countries: cc ? [cc] : [], postedAt: toIso(p.releasedDate), descriptionHtml: body,
      tags: [isRecord(p.function) ? str(p.function.label) : ""].filter(Boolean), attribution: { name: company, url } });
    if (job) { jobs.push(job); html.set(`${board}:${id}`, body); }
  }
  return { jobs, html };
}

/** Company names for feeds that do not carry one (Personio). */
const NAMES: Record<string, string> = { ada: "ADA", clark: "CLARK", neon: "Neon", prisma: "Prisma", "swan-gmbh": "Swan" };
/** Known name, else "acme-gmbh" → "Acme" (legal suffix dropped). */
export const companyFrom = (board: string) => NAMES[board] ?? board.replace(/-(gmbh|se|ag|bv|hq)$/i, "").split(/[-_]/).map((w) => w.charAt(0).toUpperCase() + w.slice(1)).join(" ");

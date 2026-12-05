import { countriesFromLocation } from "@/lib/cv/market/eligibility";
import { parseLocation } from "@/lib/geo/parse-location";
import { asArray, decodeEntities, isRecord, str, toIso } from "@/lib/cv/market/text";
import type { MarketJob, Workplace } from "@/lib/cv/market/types";
import { makeJob } from "@/lib/cv/market/sources/build";
import { companyFrom, type Load, type Read } from "@/lib/tech-jobs/sources/extra";

/**
 * Worldwide Jobs readers for employer boards beyond Greenhouse/Lever/Ashby, every work mode (the Tech & Startups parsers in
 * tech-jobs/sources/extra.ts keep remote roles only and stay as they are). Used by scripts/world-ats-run.ts on the world VPS.
 * Each reader takes one company board, returns its jobs and each job's full HTML by `${board}:${id}`, and throws when the
 * board cannot be read (so nothing closes).
 */
const REMOTE = /\bremote\b|home ?office|work from home|anywhere|fully distributed|telearbeit|teletrabajo|remoto|t[ée]l[ée]travail/i;
const HYBRID = /\bhybrid|hybride|h[íi]brido|ibrido/i;
const modeOf = (text: string): Workplace => (HYBRID.test(text) ? "hybrid" : REMOTE.test(text) ? "remote" : "onsite");

const tag = (xml: string, name: string) => {
  const m = new RegExp(`<${name}>([\\s\\S]*?)</${name}>`).exec(xml);
  return m ? m[1].replace(/^\s*<!\[CDATA\[|\]\]>\s*$/g, "").trim() : "";
};
const all = (xml: string, name: string) => [...xml.matchAll(new RegExp(`<${name}>([\\s\\S]*?)</${name}>`, "g"))].map((m) => m[1]);
const text = (s: string) => decodeEntities(s.replace(/<[^>]+>/g, "")).trim();

// ── Personio: public XML feed per company ─────────────────────────────────────────────────────────────────────────────
export function parsePersonioAll(board: string, xml: string): Read {
  if (!/<workzag-jobs/i.test(xml)) throw new Error("not a Personio feed");
  const html = new Map<string, string>();
  const jobs = all(xml, "position").flatMap((p): MarketJob[] => {
    const id = tag(p, "id");
    const title = text(tag(p, "name"));
    const offices = [tag(p, "office"), ...all(p, "additionalOffices").flatMap((a) => all(a, "office"))].map(text).filter(Boolean);
    const location = offices.join(", ");
    const body = all(p, "jobDescription").map((d) => `<h3>${text(tag(d, "name"))}</h3>${decodeEntities(tag(d, "value"))}`).join("\n");
    const company = text(tag(p, "subcompany")) || companyFrom(board);
    const url = `https://${board}.jobs.personio.de/job/${id}`;
    const job = makeJob({ source: "personio", externalId: `${board}:${id}`, title, company, url, location, remote: false,
      workplace: modeOf(`${location} ${title}`), countries: countriesFromLocation(location), postedAt: toIso(tag(p, "createdAt")), descriptionHtml: body,
      tags: [text(tag(p, "department"))].filter(Boolean), attribution: { name: company, url } });
    if (!job) return [];
    html.set(`${board}:${id}`, body);
    return [job];
  });
  return { jobs, html };
}

// ── Recruitee: public careers-site API per company ────────────────────────────────────────────────────────────────────
export function parseRecruiteeAll(board: string, data: unknown): Read {
  if (!isRecord(data) || !Array.isArray(data.offers)) throw new Error("not a Recruitee offers list");
  const html = new Map<string, string>();
  const jobs = asArray(data.offers).flatMap((o): MarketJob[] => {
    if (!isRecord(o) || (o.status && o.status !== "published")) return [];
    const title = str(o.title);
    const location = str(o.location) || [str(o.city), str(o.country)].filter(Boolean).join(", ");
    const workplace: Workplace = o.hybrid === true ? "hybrid" : o.remote === true ? "remote" : o.on_site === true ? "onsite" : modeOf(`${location} ${title}`);
    const id = str(o.id);
    const body = `${str(o.description)}\n${str(o.requirements) ? `<h3>Requirements</h3>${str(o.requirements)}` : ""}`;
    const cc = str(o.country_code).toUpperCase();
    // Recruitee's own country_code first; the text only when it names another country (AUDITORIA_LOCALIZACAO P0.1).
    const countries = parseLocation(location, { hint: /^[A-Z]{2}$/.test(cc) ? cc : "", hintTrust: "ats" }).countries;
    const company = str(o.company_name) || companyFrom(board);
    const url = str(o.careers_url);
    const job = makeJob({ source: "recruitee", externalId: `${board}:${id}`, title, company, url, applyUrl: str(o.careers_apply_url) || undefined,
      location, remote: workplace === "remote", workplace, countries, postedAt: toIso(o.published_at) ?? toIso(o.created_at),
      descriptionHtml: body, tags: [str(o.department)].filter(Boolean), attribution: { name: company, url } });
    if (!job) return [];
    html.set(`${board}:${id}`, body);
    return [job];
  });
  return { jobs, html };
}

// ── Teamtailor: public jobs RSS per company (full ad, locations, remote status) ───────────────────────────────────────
export function parseTeamtailor(board: string, xml: string): Read {
  if (!/<rss[\s>]/i.test(xml)) throw new Error("not a Teamtailor feed");
  const html = new Map<string, string>();
  const company = text(tag(tag(xml, "channel").split("<item>")[0], "title")) || companyFrom(board);
  const jobs = all(xml, "item").flatMap((it): MarketJob[] => {
    const title = text(tag(it, "title"));
    const url = text(tag(it, "link"));
    const id = /\/jobs\/(\d+)/.exec(url)?.[1] ?? text(tag(it, "guid"));
    const places = all(it, "tt:location").map((l) => [text(tag(l, "tt:city")) || text(tag(l, "tt:name")), text(tag(l, "tt:country"))].filter(Boolean).join(", ")).filter(Boolean);
    const location = places.join("; ");
    const status = text(tag(it, "remoteStatus")).toLowerCase();
    const workplace: Workplace = status === "hybrid" ? "hybrid" : status === "fully" || status === "remote" ? "remote" : modeOf(title);
    const body = decodeEntities(tag(it, "description"));
    const countries = [...new Set(places.flatMap((p) => { const c = countriesFromLocation(p); return Array.isArray(c) ? c : []; }))];
    const pub = text(tag(it, "pubDate"));
    const job = makeJob({ source: "teamtailor", externalId: `${board}:${id}`, title, company, url, location, remote: workplace === "remote", workplace,
      countries, postedAt: pub && !Number.isNaN(Date.parse(pub)) ? new Date(pub).toISOString() : null, descriptionHtml: body,
      tags: [text(tag(it, "tt:department"))].filter(Boolean), attribution: { name: company, url } });
    if (!job) return [];
    html.set(`${board}:${id}`, body);
    return [job];
  });
  return { jobs, html };
}

/** The world readers by ATS, with the board URL each one reads. */
export const WORLD_READERS: Record<"personio" | "recruitee" | "teamtailor", (board: string, load: Load) => Promise<Read>> = {
  personio: async (b, load) => parsePersonioAll(b, String(await load(`https://${b}.jobs.personio.de/xml?language=en`, "text"))),
  recruitee: async (b, load) => parseRecruiteeAll(b, await load(`https://${b}.recruitee.com/api/offers/`)),
  teamtailor: async (b, load) => parseTeamtailor(b, String(await load(`https://${b}.teamtailor.com/jobs.rss`, "text"))),
};

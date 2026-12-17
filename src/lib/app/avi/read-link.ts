import { createHash } from "node:crypto";
import { TECH_SOURCES } from "@/lib/tech-jobs/crawl";
import { DETAIL_READERS } from "@/lib/world/ats-readers-detail";
import { worldInputs } from "@/lib/world/ats-runner";
import type { WorkMode, WorldInput } from "@/lib/world/store";
import { htmlToStructuredText } from "@/lib/tech-jobs/text";
import { assertPublicUrl, guardedFetch, workplaceFrom, type Resolver } from "@/lib/cv/market/scout-intake";
import { fetchText, type FetchLike } from "@/lib/cv/market/http";
import { robotsAllows } from "@/lib/cv/market/robots";
import { hasClosedSignal } from "@/lib/cv/market/verify";
import { countriesFromLocation } from "@/lib/cv/market/eligibility";
import { asArray, decodeEntities, htmlToText, isRecord, str, toIso } from "@/lib/cv/market/text";

/**
 * Avi agent · reading a job ad from a link (SPEC_AVI_AGENTE 2026-12-17). Rules only, no AI:
 * 1. A known ATS address (Greenhouse, Lever, Ashby, Workable) is read through that ATS's public board API, the same readers
 *    as the Tech & Startups and Worldwide crawls, so the role is stored exactly as the crawl would store it.
 * 2. Any other public page: its JobPosting JSON-LD (title, employer, place, dates). No JSON-LD → "not_a_job".
 * Every request goes through the public-address guard (each redirect hop too), robots.txt, a timeout and a size cap.
 * LinkedIn and Indeed are refused (their terms forbid it, Pedro 17/12). Nothing here writes to a database.
 */
export type AviAts = "greenhouse" | "lever" | "ashby" | "workable";
export type AtsRef = { ats: AviAts; board: string; jobId: string | null };
export type LinkError = "unsafe_url" | "blocked_site" | "robots" | "unreachable" | "too_big" | "not_a_job" | "closed" | "stale";
export type LinkRead = { ok: true; job: WorldInput; ats: AtsRef | null } | { ok: false; error: LinkError };

/** Pages above this size are not read (a job ad is a few hundred KB at most). */
export const MAX_PAGE_BYTES = 2_000_000;
/** A posting older than this with no closing date is treated as stale (likely a ghost job): shown to the person, not stored. */
export const STALE_DAYS = 90;
const BLOCKED = /(^|\.)(linkedin\.com|indeed\.[a-z.]+|glassdoor\.[a-z.]+)$/i;

const BOARD = /^[A-Za-z0-9][A-Za-z0-9._-]{0,80}$/;

/** The ATS behind a job address, if it is one we read. */
export function detectAts(raw: string): AtsRef | null {
  let u: URL;
  try {
    u = new URL(raw);
  } catch {
    return null;
  }
  const host = u.hostname.toLowerCase().replace(/^www\./, "");
  const parts = u.pathname.split("/").filter(Boolean);
  const ok = (ats: AviAts, board: string | undefined, jobId: string | null): AtsRef | null => (board && BOARD.test(board) ? { ats, board, jobId } : null);
  if (/^(job-boards(\.eu)?|boards(\.eu)?)\.greenhouse\.io$/.test(host)) {
    const i = parts.indexOf("jobs");
    return ok("greenhouse", parts[0], i > 0 && /^\d+$/.test(parts[i + 1] ?? "") ? parts[i + 1] : null);
  }
  if (/^jobs(\.eu)?\.lever\.co$/.test(host)) return ok("lever", parts[0], parts[1] && /^[0-9a-f-]{20,}$/i.test(parts[1]) ? parts[1] : null);
  if (host === "jobs.ashbyhq.com") return ok("ashby", parts[0] ? decodeURIComponent(parts[0]) : undefined, parts[1] && /^[0-9a-f-]{20,}$/i.test(parts[1]) ? parts[1] : null);
  if (host === "apply.workable.com") {
    const i = parts.indexOf("j");
    return ok("workable", parts[0], i > 0 && parts[i + 1] ? parts[i + 1] : null);
  }
  return null;
}

export type ReadDeps = { fetchImpl?: FetchLike; resolve?: Resolver; now?: Date };

/** A GET through the guard with a timeout and a size cap. JSON when asked. */
function loader(deps: ReadDeps) {
  const fetchImpl = guardedFetch(deps.fetchImpl ?? fetch, deps.resolve);
  return async (url: string, as: "json" | "text" = "json"): Promise<unknown> => {
    const r = await fetchText(url, { fetchImpl, timeoutMs: 10_000 });
    if (r.status !== 200) throw new Error(`http ${r.status}`);
    if (r.text.length > MAX_PAGE_BYTES) throw new Error("too_big");
    return as === "text" ? r.text : JSON.parse(r.text);
  };
}

const daysOld = (iso: string | null, now: Date) => (iso ? (now.getTime() - new Date(iso).getTime()) / 86_400_000 : null);

/** Every role on one ATS board, as world inputs (talent pools left out). Throws when the board cannot be read. */
export async function readAtsBoard(ats: AviAts, board: string, load: (url: string, as?: "json" | "text") => Promise<unknown>): Promise<WorldInput[]> {
  if (ats === "workable") {
    const read = await DETAIL_READERS.workable(board, load);
    return read.jobs.map((j) => ({
      id: j.id, company: j.company, title: j.title, location: j.location, countries: j.countries, url: j.url, applyUrl: j.applyUrl ?? null, postedAt: j.postedAt ?? null,
      source: "workable", board: `workable:${board}`, workMode: j.workplace === "remote" ? "remote" : j.workplace === "hybrid" ? "hybrid" : "onsite", salary: j.salary ?? null,
      description: htmlToStructuredText(read.html.get(j.id.slice("workable:".length)) ?? "") || j.description,
    }));
  }
  const src = TECH_SOURCES.find((s) => s.id === ats);
  if (!src) throw new Error("unknown ats");
  return worldInputs(ats, board, await src.read(board, load));
}

/** A board reader through the public-address guard, with the timeout and size cap (for the follow cron). */
export const boardLoader = (deps: ReadDeps = {}) => loader(deps);

/** One role of an ATS board by its id. */
async function readFromAts(ref: AtsRef, load: ReturnType<typeof loader>): Promise<WorldInput | null> {
  if (!ref.jobId) return null;
  return (await readAtsBoard(ref.ats, ref.board, load)).find((i) => i.id === `${ref.ats}:${ref.board}:${ref.jobId}`) ?? null;
}

type Posting = { title: string; company: string; location: string; remote: boolean; description: string; datePosted: string | null; validThrough: string | null };

/** The JobPosting JSON-LD of a page, with the fields a card needs. */
export function postingOf(html: string): Posting | null {
  for (const m of html.matchAll(/<script[^>]*application\/ld\+json[^>]*>([\s\S]*?)<\/script>/gi)) {
    let d: unknown;
    try {
      d = JSON.parse(m[1].trim());
    } catch {
      continue;
    }
    for (const x of Array.isArray(d) ? d : isRecord(d) && Array.isArray(d["@graph"]) ? d["@graph"] : [d]) {
      if (!isRecord(x) || x["@type"] !== "JobPosting") continue;
      const places = asArray(x.jobLocation).length ? asArray(x.jobLocation) : [x.jobLocation];
      const location = places
        .flatMap((p) => (isRecord(p) && isRecord(p.address) ? [[str(p.address.addressLocality), str(p.address.addressRegion), str(p.address.addressCountry) || (isRecord(p.address.addressCountry) ? str(p.address.addressCountry.name) : "")].filter(Boolean).join(", ")] : []))
        .filter(Boolean)
        .join("; ");
      return {
        title: decodeEntities(str(x.title)),
        company: isRecord(x.hiringOrganization) ? decodeEntities(str(x.hiringOrganization.name)) : "",
        location,
        remote: str(x.jobLocationType).toUpperCase() === "TELECOMMUTE",
        description: decodeEntities(str(x.description)),
        datePosted: toIso(x.datePosted),
        validThrough: toIso(x.validThrough),
      };
    }
  }
  return null;
}

/** A plain public page with a JobPosting: the role as a world input (source "web", never indexed until validated). */
async function readFromPage(url: URL, deps: ReadDeps, load: ReturnType<typeof loader>): Promise<WorldInput | LinkError> {
  const fetchImpl = guardedFetch(deps.fetchImpl ?? fetch, deps.resolve);
  if (!(await robotsAllows(url.toString(), { fetchImpl }).catch(() => false))) return "robots";
  let html: string;
  try {
    html = String(await load(url.toString(), "text"));
  } catch (e) {
    return e instanceof Error && e.message === "too_big" ? "too_big" : "unreachable";
  }
  const p = postingOf(html);
  if (!p || !p.title || !p.company) return "not_a_job";
  const now = deps.now ?? new Date();
  if (hasClosedSignal(html) || (p.validThrough && new Date(p.validThrough).getTime() < now.getTime())) return "closed";
  const text = htmlToText(p.description, 6000);
  const workMode: WorkMode = p.remote ? "remote" : workplaceFrom(p.title, text);
  const host = url.hostname.toLowerCase().replace(/^www\./, "");
  const key = createHash("sha1").update(`${host}${url.pathname}`).digest("hex").slice(0, 16);
  return {
    id: `web:${host}:${key}`.slice(0, 191), company: p.company.slice(0, 160), title: p.title.slice(0, 300), location: p.location, countries: countriesFromLocation(p.location),
    url: url.toString(), applyUrl: null, postedAt: p.datePosted, source: "web", board: `web:${host}`.slice(0, 120), workMode, salary: null, description: htmlToStructuredText(p.description) || text,
  };
}

/** Reads one pasted link. `stale` and `closed` are reported (the card says so); only an ok read may be stored. */
export async function readJobLink(raw: string, deps: ReadDeps = {}): Promise<LinkRead> {
  let url: URL;
  try {
    url = await assertPublicUrl(raw.trim(), deps.resolve);
  } catch {
    return { ok: false, error: "unsafe_url" };
  }
  url.hash = "";
  if (BLOCKED.test(url.hostname)) return { ok: false, error: "blocked_site" };
  const load = loader(deps);
  const ats = detectAts(url.toString());
  let job: WorldInput | null = null;
  if (ats) {
    try {
      job = await readFromAts(ats, load);
    } catch {
      return { ok: false, error: "unreachable" };
    }
    if (!job) return { ok: false, error: ats.jobId ? "closed" : "not_a_job" };
  } else {
    const r = await readFromPage(url, deps, load);
    if (typeof r === "string") return { ok: false, error: r };
    job = r;
  }
  const age = daysOld(job.postedAt ?? null, deps.now ?? new Date());
  if (age !== null && age > STALE_DAYS) return { ok: false, error: "stale" };
  return { ok: true, job, ats };
}

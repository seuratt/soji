import { sourceIdRange } from "@/lib/world/db";
import { createHash } from "node:crypto";
import { Prisma } from "@/generated/prisma-world";
import { wdb } from "./db";
import { primaryCountry, qualified, storeWorldRole, type StoreOutcome, type WorkMode } from "./store";
import { regionsOf } from "@/lib/tech-jobs/classify";
import { variantList, type Variant } from "@/lib/tech-jobs/clones";
import { htmlToStructuredText } from "@/lib/tech-jobs/text";
import { mergeCountries } from "@/lib/cv/market/eligibility";
import { countryCode } from "@/lib/location";
import { afterWorldWrite } from "./app-facets";

/**
 * Jobs by Workable (jobs.workable.com) for Worldwide Jobs: every role every Workable customer publishes, all work modes (Pedro,
 * 2026-11-30: "podem vir todas, desde que não sejam duplicadas"). Read through the public search API the site itself uses
 * (/api/v1/jobs, no key). Checked 2026-11-30: robots.txt does not block /api and signals search=yes; the job-board terms
 * (jobs.workable.com/terms) do not forbid automated reading. Measured the same day: 173,558 roles, 20 per page, ~0.45 s per
 * request; a week of roles (4,154) had no role we already store from another source and 31% per-country copies.
 *
 * Duplicates:
 *  - Workable lists one row per country for a role posted in several countries (same company, title, work mode and text, other
 *    id and link). Those rows share one externalId (company id + title + work mode + text hash) and become one role with a link
 *    per place (`variants`), like the copies of a Workday requisition.
 *  - The same role from another source is caught by storeWorldRole's dedupKey.
 *
 * Pace (the API is behind a Cloudflare rate rule). On 2026-11-30 a probe sent ~400 requests in ~6 minutes (~65 a minute) from
 * one IP and got 429 with Retry-After 86,375 s: a 24-hour block of /api only (the site and apply.workable.com kept answering).
 * The site always asks for 20 roles a page, so reading all ~174,000 roles takes ~8,700 requests whatever we do. Spread over a day
 * that is ~6 a minute, ten times under the rate that was blocked:
 *  - at most PAGES_PER_SLICE pages per cron call, and no call sooner than SLICE_GAP_MS after the last one (manual or doubled
 *    cron calls cannot speed it up): at most ~9,200 pages a day;
 *  - a 429 pauses the source until its Retry-After (plus a margin) and the call returns at once: the cron and the other sources
 *    are never held up, and nothing is retried while blocked;
 *  - requests carry an honest User-Agent with the site address;
 *  - the source is off unless WORKABLE_WORLD=on.
 *
 * Two lanes, each a chain of page tokens kept in WorldCrawlState (`token`), so a lane resumes on the right page next call:
 *  - the full pass reads the whole list (~24 h at this pace); when it ends, Workable roles it did not see close (the list is the
 *    source of truth), and the next pass starts PASS_GAP_MS later;
 *  - the fresh lane reads the last day's roles (day_range=1, ~4,000 rows, ~205 pages) once every FRESH_EVERY_MS, so a role
 *    posted after a pass started does not wait for the next pass. It runs between pages of the pass, within the same pace.
 */
export const SOURCE = "workable";
const PASS = "workable";
const FRESH = "workable:new";
export const PASS_GAP_MS = 3_600_000;
export const FRESH_EVERY_MS = 24 * 3_600_000;
/** 32 pages every 5-minute cron call ≈ 6.4 requests a minute, ~9,200 a day: one full pass plus the fresh lane. */
export const PAGES_PER_SLICE = 32;
export const SLICE_GAP_MS = 4 * 60_000;
/** Added to a 429's Retry-After, so the first request after a block does not land on its last second. */
const BLOCK_MARGIN_MS = 15 * 60_000;
/** Pause when a 429 comes without Retry-After. */
const DEFAULT_BLOCK_MS = 24 * 3_600_000;
const API = "https://jobs.workable.com/api/v1/jobs";

type WkLocation = { city?: string | null; subregion?: string | null; countryName?: string | null };
export type WkJob = {
  id: string;
  title: string;
  state?: string;
  description?: string | null;
  requirementsSection?: string | null;
  benefitsSection?: string | null;
  employmentType?: string | null;
  url: string;
  language?: string | null;
  locations?: string[] | null;
  location?: WkLocation | null;
  created?: string | null;
  company?: { id?: string | null; title?: string | null; website?: string | null } | null;
  workplace?: string | null;
};
export type WkPage =
  | { ok: true; total: number; jobs: WkJob[]; next: string | null }
  | { ok: false; reason: string; status?: number; retryAfterMs?: number };
export type WkDeps = { list: (params: Record<string, string>) => Promise<WkPage> };

export const defaultWkDeps: WkDeps = {
  async list(params) {
    try {
      const res = await fetch(`${API}?${new URLSearchParams({ query: "", ...params })}`, {
        headers: { "User-Agent": "Mozilla/5.0 (compatible; SOJI-Studio-Jobs/1.0; +https://hiring.sojistudio.com)", Accept: "application/json" },
        signal: AbortSignal.timeout(15_000),
      });
      if (!res.ok) {
        const ra = Number(res.headers.get("retry-after"));
        return { ok: false, reason: `http ${res.status}`, status: res.status, retryAfterMs: Number.isFinite(ra) && ra > 0 ? ra * 1000 : undefined };
      }
      const d = (await res.json()) as { totalSize?: number; jobs?: WkJob[]; nextPageToken?: string | null };
      return { ok: true, total: Number(d.totalSize ?? 0), jobs: d.jobs ?? [], next: d.nextPageToken || null };
    } catch (e) {
      return { ok: false, reason: e instanceof Error ? e.message.slice(0, 120) : "error" };
    }
  },
};

const clean = (s: string | null | undefined) => (s ?? "").replace(/\s+/g, " ").trim();
const squash = (x: string) => x.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, " ").trim();
const sha = (s: string) => createHash("sha1").update(s).digest("hex");

export const wkWorkMode = (w: string | null | undefined): WorkMode => (w === "remote" ? "remote" : w === "hybrid" ? "hybrid" : "onsite");

/** "Sines, Portugal" / "Portugal" from Workable's place (city, region, country); the country alone when there is no city. */
export function wkPlace(j: WkJob): { label: string; countries: string[] } {
  const l = j.location ?? {};
  const country = clean(l.countryName);
  const code = country ? countryCode(country) : undefined;
  const city = clean(l.city);
  const label = [city, country].filter(Boolean).join(", ") || clean((j.locations ?? []).find((x) => x && x !== "TELECOMMUTE")) || "Unspecified";
  return { label: label.slice(0, 120), countries: code ? [code] : [] };
}

/** Plain text in the world pages' format: the posting, then requirements and benefits as their own sections, then the facts. */
export function wkDescription(j: WkJob): string {
  const parts = [htmlToStructuredText(j.description ?? "")];
  const req = htmlToStructuredText(j.requirementsSection ?? "");
  const ben = htmlToStructuredText(j.benefitsSection ?? "");
  if (req) parts.push("Requirements", req);
  if (ben) parts.push("Benefits", ben);
  if (clean(j.employmentType)) parts.push(`• Employment type: ${clean(j.employmentType)}`);
  parts.push("Source: Jobs by Workable (jobs.workable.com), from the employer's Workable careers page.");
  return parts.filter(Boolean).join("\n\n");
}

/**
 * One id for every per-country copy of a role: company + title + work mode + text. A role whose text changes gets a new id, so
 * the old row closes at the end of the pass and the new one opens (a rare, harmless swap).
 */
export function wkGroupId(j: WkJob, description: string): string {
  const company = clean(j.company?.id) || squash(clean(j.company?.title));
  const key = sha([squash(j.title), wkWorkMode(j.workplace), sha(squash(description))].join("|")).slice(0, 24);
  return `${SOURCE}:${company.slice(0, 60)}:${key}`;
}

/** The world-store input for one Workable row, or null when it should not be stored (unpublished, no company, not qualified). */
export function wkRole(j: WkJob) {
  if ((j.state && j.state !== "published") || !j.title || !j.url || !clean(j.company?.title)) return null;
  if (!qualified(j.title)) return null;
  const description = wkDescription(j);
  const place = wkPlace(j);
  const title = clean(j.title).slice(0, 300);
  const primary = {
    id: wkGroupId(j, description), source: SOURCE, board: SOURCE, company: clean(j.company?.title), title, location: place.label,
    countries: place.countries, url: j.url, applyUrl: j.url, description, postedAt: j.created && /^\d{4}-\d{2}-\d{2}/.test(j.created) ? j.created.slice(0, 10) : null,
    workMode: wkWorkMode(j.workplace), salary: null,
  };
  return { primary, title, countries: place.countries, location: place.label, postedAt: primary.postedAt, variants: null, place };
}

function fromVariants(variants: Variant[]) {
  const merged = mergeCountries(variants.map((v) => (v.countries.includes("worldwide") ? "worldwide" : v.countries)));
  const countries = merged === "worldwide" ? ["worldwide"] : merged;
  const places = [...new Set(variants.map((v) => v.location).filter(Boolean))];
  const location = places.length <= 3 ? places.join(", ") : `${places.slice(0, 3).join(", ")} +${places.length - 3}`;
  return { countries, country: primaryCountry(countries), regions: regionsOf(countries), location: location.slice(0, 300) };
}

export type WkOutcome = StoreOutcome | "copy" | "skipped";

/**
 * Stores one Workable row. The first row of a role seen since `since` writes the role (one place); a later row of the same role
 * in the same lane only adds its place and link, so a pass rebuilds each role's places from what Workable lists now.
 */
export async function storeWorkableRow(j: WkJob, since: Date, now = new Date()): Promise<WkOutcome> {
  const g = wkRole(j);
  if (!g) return "skipped";
  const db = wdb();
  const row = await db.worldJob.findUnique({ where: { externalId: g.primary.id }, select: { id: true, url: true, location: true, countries: true, variants: true, lastSeenAt: true, closedAt: true } });
  if (row && !row.closedAt && row.lastSeenAt >= since) {
    const current = variantList(row.variants);
    const rowCountries = Array.isArray(row.countries) ? row.countries.filter((c): c is string => typeof c === "string") : [];
    const variants = current.length ? current : [{ location: row.location, countries: rowCountries, url: row.url, applyUrl: row.url }];
    if (!variants.some((v) => v.url === g.primary.url)) variants.push({ location: g.place.label, countries: g.place.countries, url: g.primary.url, applyUrl: g.primary.url });
    variants.sort((a, b) => a.location.localeCompare(b.location));
    await db.worldJob.update({
      where: { id: row.id },
      data: { variants: variants.length > 1 ? (variants as unknown as Prisma.InputJsonValue) : Prisma.DbNull, ...fromVariants(variants), lastSeenAt: now, missCount: 0 },
    });
    await afterWorldWrite([row.id]);
    return "copy";
  }
  return storeWorldRole({ primary: g.primary, title: g.title, countries: g.countries, location: g.location, postedAt: g.postedAt, variants: null }, now);
}

export type WkSlice = {
  lane: "pass" | "fresh" | null; ran: boolean; reason?: string; pages: number; listed: number;
  added: number; updated: number; same: number; copies: number; duplicates: number; skipped: number; full: number; closed: number; laneDone: boolean;
};

const due = (st: { token: string | null; lastPassAt: Date | null }, every: number, now: Date) => Boolean(st.token) || !st.lastPassAt || now.getTime() - st.lastPassAt.getTime() >= every;

/**
 * One cron slice: up to PAGES_PER_SLICE pages of the fresh lane when it is due (or running), else of the full pass. Does nothing
 * while paused (pace or 429) or when neither lane is due. A failed page is read again later; nothing closes on a pass with a
 * failed page.
 */
export async function workableSlice(budgetMs: number, deps: WkDeps = defaultWkDeps, now = new Date()): Promise<WkSlice> {
  const res: WkSlice = { lane: null, ran: false, pages: 0, listed: 0, added: 0, updated: 0, same: 0, copies: 0, duplicates: 0, skipped: 0, full: 0, closed: 0, laneDone: false };
  // Off until the pace is proven (pace test 2026-12-01); WORKABLE_WORLD=on turns it on.
  if (process.env.WORKABLE_WORLD !== "on") return { ...res, reason: "off" };
  const deadline = Date.now() + budgetMs;
  const db = wdb();
  const pass = await db.worldCrawlState.upsert({ where: { source: PASS }, create: { source: PASS }, update: {} });
  if (pass.pausedUntil && pass.pausedUntil > now) return { ...res, reason: "paused" };
  const fresh = await db.worldCrawlState.upsert({ where: { source: FRESH }, create: { source: FRESH }, update: {} });
  // The fresh lane waits until a full pass has run once (the pass reads those roles anyway).
  const lane = pass.passes > 0 && due(fresh, FRESH_EVERY_MS, now) ? fresh : due(pass, PASS_GAP_MS, now) ? pass : null;
  if (!lane) return { ...res, reason: "not due" };
  res.lane = lane === pass ? "pass" : "fresh";
  res.ran = true;
  // The pace lives on the pass row, for both lanes: the next call may not send a request before this.
  await db.worldCrawlState.update({ where: { source: PASS }, data: { pausedUntil: new Date(now.getTime() + SLICE_GAP_MS) } });
  // A lane that starts records its start: rows of a role seen after it only add places; the pass closes roles not seen since.
  const started = !lane.token || !lane.lastRunAt ? now : lane.lastRunAt;
  if (!lane.token) await db.worldCrawlState.update({ where: { source: lane.source }, data: { lastRunAt: started } });
  const params = (token: string | null): Record<string, string> => ({ ...(lane === fresh ? { day_range: "1" } : {}), ...(token ? { pageToken: token } : {}) });
  let token = lane.token;
  let total = 0;
  let finished = false;
  while (Date.now() < deadline && res.pages < PAGES_PER_SLICE) {
    const r = await deps.list(params(token));
    if (!r.ok) {
      if (r.status === 429) {
        // Blocked: no request at all until the block ends. The cron goes on with the other sources.
        const until = new Date(Date.now() + (r.retryAfterMs ?? DEFAULT_BLOCK_MS) + BLOCK_MARGIN_MS);
        await db.worldCrawlState.update({ where: { source: PASS }, data: { pausedUntil: until } });
        console.error("[world-workable] rate limited, paused until", until.toISOString(), "after", res.pages, "pages");
        return { ...res, reason: "rate limited" };
      }
      if (token && r.status && r.status >= 400 && r.status < 500) {
        // The page token is no longer accepted: the lane ends without closing anything and starts over when due again.
        console.error("[world-workable] token refused", res.lane, r.reason);
        await db.worldCrawlState.update({ where: { source: lane.source }, data: { token: null, lastPassAt: now } });
        return { ...res, reason: "token refused" };
      }
      console.error("[world-workable] page failed", res.lane, r.reason);
      return { ...res, reason: r.reason };
    }
    res.pages++;
    res.listed += r.jobs.length;
    total = r.total;
    for (const j of r.jobs) {
      // The fresh lane only adds: a role already open gets this row's place, and the full pass rebuilds places from scratch.
      const out = await storeWorkableRow(j, lane === pass ? started : new Date(0), now);
      if (out === "added") res.added++; else if (out === "updated") res.updated++; else if (out === "same") res.same++; else if (out === "copy") res.copies++;
      else if (out === "skipped") res.skipped++; else if (out === "full") res.full++; else res.duplicates++;
    }
    token = r.jobs.length ? r.next : null;
    await db.worldCrawlState.update({ where: { source: lane.source }, data: { token } });
    if (!token) { finished = true; break; }
  }
  if (!finished) return res;
  if (lane === pass) {
    // Every page read: roles the pass did not see have left Workable. Unless the list suddenly holds far fewer rows than roles
    // are open here (an outage answering with a near-empty list must not close everything).
    const open = await db.worldJob.count({ where: { ...sourceIdRange(SOURCE), closedAt: null } });
    if (total >= open * 0.5) res.closed = (await db.worldJob.updateMany({ where: { ...sourceIdRange(SOURCE), closedAt: null, lastSeenAt: { lt: started } }, data: { closedAt: now, missCount: 1 } })).count;
  }
  await db.worldCrawlState.update({ where: { source: lane.source }, data: { token: null, passes: { increment: 1 }, lastPassAt: now } });
  res.laneDone = true;
  return res;
}

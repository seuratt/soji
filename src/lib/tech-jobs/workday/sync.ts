import { createHash } from "node:crypto";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { fetchJson, fetchText } from "@/lib/cv/market/http";
import { mergeCountries } from "@/lib/cv/market/eligibility";
import { isRealRole, techSlug, TECH_JOBS_OPT_OUT } from "../crawl";
import { areaOf, regionsOf } from "../classify";
import { wordCount } from "../text";
import { baseTitle, sameDescription, variantList, type Variant } from "../clones";
import { WORKDAY_SITES } from "./sites";
import { listRemote, parseSite, readDetail, siteAllowed, workdayLocationCountries, type Fetch, type WorkdayRole, type WorkdaySite } from "./reader";

/**
 * Workday in Tech & Startups (Pedro, 2026-11-26: "every 2 days see which roles are still open, the new ones and the ones that
 * left"; all pages indexable under the usual 150-word rule). One cron call = one slice of ~80 s:
 *
 *  A. List scan, every 2 days (LIST_EVERY_MS): every site's remote roles, 20 per request, no descriptions. New paths become
 *     `pending`; seen ones are refreshed; a stored role missing from a COMPLETE scan gets `checkAt` (a failed or partial scan
 *     changes nothing). robots.txt is read again for every site on every scan; a site that now disallows is dropped at once.
 *  B. Confirmations: each missing role's detail is read once. 404 / no longer posted → the role closes now (so a role that left
 *     disappears within one cycle). Still posted → it stays; a second complete scan without it closes it anyway.
 *  C. Details of new roles only (one request each): remote check, the same filters as the other sources, then a TechJob.
 *     The same requisition on two sites of one employer is one role; copies of one role per US state or country (same title
 *     without the place, description ≥60% the same) become one role with per-location links, like clones.ts.
 */
export const LIST_EVERY_MS = 44 * 3_600_000;
const LANES = 6;
const STATE_ID = "workday";

export type Deps = { fetch: Fetch; robots: (host: string) => Promise<string | null> };

const politeFetch: Fetch = (url, init) => fetchJson(url, init, { timeoutMs: 20_000 });
const politeRobots = async (host: string) => {
  try {
    const r = await fetchText(`https://${host}/robots.txt`, { timeoutMs: 15_000 });
    if (r.status === 200) return r.text;
    return r.status >= 500 ? null : ""; // 4xx: no robots file, everything allowed; 5xx: unknown, treat as disallowed
  } catch {
    return null;
  }
};
export const defaultDeps: Deps = { fetch: politeFetch, robots: politeRobots };

const postingKey = (site: string, path: string) => createHash("sha1").update(`${site}${path}`).digest("hex");
const chunks = <T,>(xs: T[], n = 500) => Array.from({ length: Math.ceil(xs.length / n) }, (_, i) => xs.slice(i * n, i * n + n));

/** Runs `work` on items with LANES in parallel until the items or the time run out. Returns how many were done. */
async function lanes<T>(items: T[], deadline: number, work: (item: T) => Promise<void>): Promise<number> {
  let next = 0;
  let done = 0;
  await Promise.all(Array.from({ length: LANES }, async () => {
    while (next < items.length && Date.now() < deadline) {
      const item = items[next++];
      try { await work(item); } catch (e) { console.error("[tech-workday] item failed", e instanceof Error ? e.message : "error"); }
      done++;
    }
  }));
  return done;
}

/**
 * Runs `work` on items with LANES in parallel, one employer (tenant) per lane at a time: requests to one employer's host go
 * one per second anyway, and two lanes on one employer could both create the same role or miss each other's copies.
 */
async function tenantLanes<T extends { site: string }>(items: T[], deadline: number, work: (item: T) => Promise<void>): Promise<number> {
  const by = new Map<string, T[]>();
  for (const it of items) {
    const t = it.site.split("/")[0];
    (by.get(t) ?? by.set(t, []).get(t)!).push(it);
  }
  const queues = [...by.values()];
  let done = 0;
  await lanes(queues, deadline, async (q) => {
    for (const it of q) {
      if (Date.now() >= deadline) return;
      try { await work(it); } catch (e) { console.error("[tech-workday] item failed", e instanceof Error ? e.message : "error"); }
      done++;
    }
  });
  return done;
}

// ── A. List scan ─────────────────────────────────────────────────────────────────────────────────────────────────────
export type ScanResult = { site: string; ok: boolean; reason?: string; listed: number; added: number; missing: number };

export async function scanSite(s: WorkdaySite, deps: Deps, robotsCache: Map<string, string | null>, now = new Date()): Promise<ScanResult> {
  if (!robotsCache.has(s.host)) robotsCache.set(s.host, await deps.robots(s.host));
  const txt = robotsCache.get(s.host);
  if (txt === null || txt === undefined) return { site: s.key, ok: false, reason: "robots unreachable", listed: 0, added: 0, missing: 0 };
  if (!siteAllowed(txt, s) || TECH_JOBS_OPT_OUT.includes(`workday:${s.key}`)) {
    const n = await dropSite(s.key, now);
    return { site: s.key, ok: false, reason: "disallowed", listed: 0, added: 0, missing: n };
  }
  const list = await listRemote(s, deps.fetch);
  if (!list.ok) return { site: s.key, ok: false, reason: list.reason, listed: 0, added: 0, missing: 0 };

  const listed = new Map(list.postings.map((p) => [postingKey(s.key, p.path), p]));
  const existing = await prisma.workdayPosting.findMany({ where: { site: s.key }, select: { id: true, key: true, state: true, externalId: true } });
  const known = new Set(existing.map((e) => e.key));
  const fresh = [...listed].filter(([k]) => !known.has(k)).map(([key, p]) => ({ key, site: s.key, path: p.path.slice(0, 600), title: p.title.slice(0, 300), lastSeenAt: now, firstSeenAt: now }));
  for (const c of chunks(fresh)) await prisma.workdayPosting.createMany({ data: c, skipDuplicates: true });

  const seen = existing.filter((e) => listed.has(e.key));
  for (const c of chunks(seen.map((e) => e.id))) await prisma.workdayPosting.updateMany({ where: { id: { in: c } }, data: { lastSeenAt: now, missCount: 0, checkAt: null } });
  // A posting that comes back after closing is read again.
  const back = seen.filter((e) => e.state === "closed").map((e) => e.id);
  for (const c of chunks(back)) await prisma.workdayPosting.updateMany({ where: { id: { in: c } }, data: { state: "pending" } });
  const liveIds = [...new Set(seen.filter((e) => e.state === "stored" && e.externalId).map((e) => e.externalId!))];
  for (const c of chunks(liveIds)) await prisma.techJob.updateMany({ where: { externalId: { in: c }, closedAt: null }, data: { lastSeenAt: now, missCount: 0 } });

  const gone = existing.filter((e) => !listed.has(e.key) && e.state !== "closed");
  // Never stored (pending/skipped): nothing on the site to remove.
  for (const c of chunks(gone.filter((e) => e.state !== "stored").map((e) => e.id))) await prisma.workdayPosting.updateMany({ where: { id: { in: c } }, data: { state: "closed", checkAt: null } });
  // Stored: confirm with one detail read (phase B).
  for (const c of chunks(gone.filter((e) => e.state === "stored").map((e) => e.id))) await prisma.workdayPosting.updateMany({ where: { id: { in: c } }, data: { missCount: { increment: 1 }, checkAt: now } });
  return { site: s.key, ok: true, listed: listed.size, added: fresh.length, missing: gone.length };
}

/** robots.txt now disallows the site (or the employer opted out): every role from it leaves the site. */
async function dropSite(site: string, now: Date): Promise<number> {
  const postings = await prisma.workdayPosting.findMany({ where: { site, state: { not: "closed" } }, select: { id: true, path: true, state: true, externalId: true } });
  for (const p of postings) {
    if (p.state === "stored" && p.externalId) await detach(p.id, p.externalId, p.path, now);
  }
  for (const c of chunks(postings.map((p) => p.id))) await prisma.workdayPosting.updateMany({ where: { id: { in: c } }, data: { state: "closed", checkAt: null } });
  return postings.length;
}

// ── Roles: create, group, detach ─────────────────────────────────────────────────────────────────────────────────────
const REMOTE_WORDS = /\b(?:fully\s+|100%\s+)?(?:remote|virtual|work from home|wfh|home ?office|home.?based|t[ée]l[ée]travail|teletrabajo|telecommute)\b/gi;
/** "Remote, Bulgaria" → "Bulgaria"; "Remote-MO" → "MO"; "Remote" → "Remote". */
export const placeLabel = (loc: string) =>
  loc.replace(REMOTE_WORDS, " ").replace(/\s*([-–—,:/|])\s*(?=[-–—,:/|]|$)/g, "").replace(/^[\s\-–—,:/|]+|[\s\-–—,:/|]+$/g, "").replace(/\s+/g, " ").trim() || "Remote";

/** "Remote · Bulgaria, Romania, Serbia +3" (or the single location as written). */
export function locationLine(locations: string[]): string {
  const places = [...new Set(locations.map(placeLabel).filter((l) => l !== "Remote"))];
  if (places.length === 0) return "Remote";
  if (locations.length === 1) return locations[0].slice(0, 300);
  return (places.length <= 3 ? `Remote · ${places.join(", ")}` : `Remote · ${places.slice(0, 3).join(", ")} +${places.length - 3}`).slice(0, 300);
}

const roleFields = (role: WorkdayRole, site: string, now: Date) => {
  const countries = role.countries === "worldwide" ? ["worldwide"] : role.countries;
  return {
    source: "workday", board: site.slice(0, 80), company: role.company.slice(0, 160), title: role.title.slice(0, 300), url: role.url.slice(0, 1000),
    applyUrl: null, location: locationLine(role.locations), countries, postedAt: role.postedAt ? new Date(role.postedAt) : null,
    description: role.description, words: wordCount(role.description), tags: [] as string[], salary: null,
    area: areaOf(role.title), regions: regionsOf(countries), lastSeenAt: now, missCount: 0, closedAt: null,
  };
};

type JobRow = { id: string; externalId: string; title: string; location: string; countries: Prisma.JsonValue; url: string; applyUrl: string | null; description: string; variants: Prisma.JsonValue; company: string };
const asCountries = (v: Prisma.JsonValue): string[] | "worldwide" => {
  const a = Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : [];
  return a.includes("worldwide") ? "worldwide" : a;
};

const squash = (x: string) => x.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, " ").trim();
const ONLY_REMOTE = /^(?:(?:fully|100%)\s+)?(?:remote|virtual|work from home|wfh|home based|telecommute)$/i;
const LANGUAGE = /\b(speaker|speaking|language|native|fluent|bilingual)\b/i;

/**
 * Title without a trailing place for Workday copies: "Claims Specialist - Remote MO", "… (Remote - Texas)", "… - Remote, PA"
 * → "Claims Specialist". A segment is a place when, without the remote words, it is a US state or a country/city the location
 * parser reads (at most 3 words, not a language), or one of the posting's own locations.
 */
export function workdayBaseTitle(title: string, locations: string[]): string {
  let t = baseTitle(title, locations[0] ?? "");
  const own = new Set(locations.flatMap((l) => [squash(l), squash(placeLabel(l))]));
  for (let i = 0; i < 3; i++) {
    const m = /^(.*\S)\s*(?:[-–—|,:/]|\()\s*([^-–—|,:/(]+?)\)?\s*$/.exec(t);
    if (!m) break;
    const seg = m[2].trim();
    const rest = seg.replace(/\b(?:fully\s+)?remote\b|\bvirtual\b|work from home/gi, " ").replace(/[^A-Za-z ]+/g, " ").replace(/\s+/g, " ").trim();
    const place = ONLY_REMOTE.test(seg) || own.has(squash(seg)) || (rest !== "" && rest.split(" ").length <= 3 && !LANGUAGE.test(rest) && (() => {
      const c = workdayLocationCountries(`Remote ${rest}`);
      // A bare 2-letter segment is a place only as a US state ("MO"), never a country code ("AI" is a title word, not Anguilla).
      if (/^[A-Za-z]{1,2}$/.test(rest)) return Array.isArray(c) && c.length === 1 && c[0] === "US" && rest === rest.toUpperCase();
      return c === "worldwide" || c.length > 0;
    })());
    if (!place) break;
    t = m[1].replace(/[\s\-–—|,:/(]+$/, "").trim();
  }
  return t.replace(/[\s\-–—|,:/(]+$/, "").trim() || title.trim();
}

/** An open role of the same employer that this new posting is a copy of (same title without the place, similar description). */
async function findCopy(role: WorkdayRole, tenant: string): Promise<JobRow | null> {
  const base = workdayBaseTitle(role.title, role.locations);
  const rows = await prisma.techJob.findMany({
    where: { source: "workday", board: { startsWith: `${tenant}/` }, closedAt: null, title: { startsWith: base.slice(0, 60) } },
    select: { id: true, externalId: true, title: true, location: true, countries: true, url: true, applyUrl: true, description: true, variants: true, company: true },
    take: 20,
  });
  return rows.find((r) => squash(workdayBaseTitle(r.title, [r.location])) === squash(base) && sameDescription(r.description, role.description)) ?? null;
}

/** The place a stored role or new copy stands for: its location line without "Remote · " or the remote words. */
const placeOfLine = (line: string) => {
  const s = line.replace(/^Remote\s*·\s*/i, "").trim();
  return placeLabel(s) === "Remote" ? s || "Remote" : placeLabel(s);
};
const variantOf = (j: { location: string; countries: string[] | "worldwide"; url: string; applyUrl?: string | null }): Variant => ({
  location: placeOfLine(j.location).slice(0, 120), countries: j.countries === "worldwide" ? ["worldwide"] : j.countries, url: j.url, applyUrl: j.applyUrl ?? null,
});

function fromVariants(variants: Variant[]) {
  const countries = mergeCountries(variants.map((v) => (v.countries.includes("worldwide") ? "worldwide" : v.countries)));
  const list = countries === "worldwide" ? ["worldwide"] : countries;
  const places = [...new Set(variants.map((v) => v.location).filter((l) => l && l !== "Remote"))];
  const location = places.length === 0 ? "Remote" : places.length <= 3 ? `Remote · ${places.join(", ")}` : `Remote · ${places.slice(0, 3).join(", ")} +${places.length - 3}`;
  return { countries: list, regions: regionsOf(list), location: location.slice(0, 300) };
}

/** Adds a copy (one more state or country) to a stored role as a per-location posting. */
async function addCopy(job: JobRow, role: WorkdayRole, now: Date) {
  const current = variantList(job.variants);
  const variants = current.length ? current : [variantOf({ location: job.location, countries: asCountries(job.countries), url: job.url, applyUrl: job.applyUrl })];
  if (!variants.some((v) => v.url === role.url)) variants.push(variantOf({ location: role.locations.map(placeLabel).join(", "), countries: role.countries, url: role.url }));
  variants.sort((a, b) => a.location.localeCompare(b.location));
  await prisma.techJob.update({
    where: { id: job.id },
    data: { title: workdayBaseTitle(job.title, [job.location]).slice(0, 300), variants: variants as unknown as Prisma.InputJsonValue, ...fromVariants(variants), lastSeenAt: now, missCount: 0 },
  });
}

/**
 * A posting left (or its site was dropped). Its role closes when no other live posting holds it; otherwise only this
 * posting's location leaves the role (and if it was the main link, the next location's link becomes the main one).
 */
async function detach(postingId: string, externalId: string, path: string, now: Date) {
  const others = await prisma.workdayPosting.count({ where: { externalId, state: "stored", id: { not: postingId } } });
  const job = await prisma.techJob.findUnique({ where: { externalId }, select: { id: true, url: true, applyUrl: true, variants: true, closedAt: true } });
  if (!job || job.closedAt) return;
  if (others === 0) {
    await prisma.techJob.update({ where: { id: job.id }, data: { closedAt: now, missCount: 2 } });
    return;
  }
  const variants = variantList(job.variants).filter((v) => !v.url.endsWith(path));
  if (!variants.length) return;
  const main = job.url.endsWith(path) ? { url: variants[0].url.slice(0, 1000), applyUrl: variants[0].applyUrl } : {};
  await prisma.techJob.update({
    where: { id: job.id },
    data: { ...main, variants: variants.length > 1 ? (variants as unknown as Prisma.InputJsonValue) : Prisma.DbNull, ...fromVariants(variants) },
  });
}

/** Field roles some employers file as "Remote" (home-based, but on the road in one territory): not remote work. */
const FIELD_ROLE = /\bfield (service|engineer|technician|consultant|clinical|specialist|representative)|\bservice (technician|engineer)\b|(?<!pharmacy )\btechni(cian|k|czka)\b|\bmechanic\b|\bdriver\b|\binstaller\b/i;

export type DetailOutcome = "added" | "linked" | "copy" | "skipped" | "gone" | "retry";

/** Phase C for one pending posting. */
export async function storePosting(p: { id: string; site: string; path: string }, s: WorkdaySite, deps: Deps, now = new Date()): Promise<DetailOutcome> {
  const r = await readDetail(s, p.path, deps.fetch);
  if (r.kind === "gone") { await prisma.workdayPosting.update({ where: { id: p.id }, data: { state: "closed" } }); return "gone"; }
  if (r.kind === "error") {
    // Rate limits and server errors are retried next slice; other refusals will not change.
    if (r.status === 429 || r.status >= 500 || r.status === 0) return "retry";
    await prisma.workdayPosting.update({ where: { id: p.id }, data: { state: "skipped" } });
    return "skipped";
  }
  const role = r.role;
  if (!role.remote || !role.title || !isRealRole(role.title) || FIELD_ROLE.test(role.title) || !role.description) {
    await prisma.workdayPosting.update({ where: { id: p.id }, data: { state: "skipped" } });
    return "skipped";
  }
  const link = (externalId: string) => prisma.workdayPosting.update({ where: { id: p.id }, data: { state: "stored", externalId, checkAt: null, missCount: 0 } });

  // Same requisition already stored (another site of the employer, or a role that closed and came back).
  const same = await prisma.techJob.findUnique({ where: { externalId: role.externalId }, select: { id: true, closedAt: true } });
  if (same) {
    if (same.closedAt) await prisma.techJob.update({ where: { id: same.id }, data: { ...roleFields(role, p.site, now), variants: Prisma.DbNull } });
    else await prisma.techJob.update({ where: { id: same.id }, data: { lastSeenAt: now, missCount: 0 } });
    await link(role.externalId);
    return "linked";
  }
  const copy = await findCopy(role, s.tenant.toLowerCase());
  if (copy) {
    await addCopy(copy, role, now);
    await link(copy.externalId);
    return "copy";
  }
  try {
    await prisma.techJob.create({ data: { externalId: role.externalId, slug: techSlug(role.title, role.company, role.externalId), firstSeenAt: now, ...roleFields(role, p.site, now) } });
  } catch (e) {
    // Created a moment ago by another posting of the same requisition: link to it.
    if (!(e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002")) throw e;
    await link(role.externalId);
    return "linked";
  }
  await link(role.externalId);
  return "added";
}

/** Phase B for one stored posting that a complete scan missed. */
export async function confirmPosting(p: { id: string; site: string; path: string; externalId: string | null; missCount: number }, s: WorkdaySite, deps: Deps, now = new Date()) {
  const r = await readDetail(s, p.path, deps.fetch);
  const close = async () => {
    if (p.externalId) await detach(p.id, p.externalId, p.path, now);
    await prisma.workdayPosting.update({ where: { id: p.id }, data: { state: "closed", checkAt: null } });
    return "closed" as const;
  };
  if (r.kind === "gone") return close();
  // Still posted but off the remote list twice in a row (moved to on-site, or hidden): it leaves too.
  if (r.kind === "open") return p.missCount >= 2 ? close() : (await prisma.workdayPosting.update({ where: { id: p.id }, data: { checkAt: null } }), "kept" as const);
  if (p.missCount >= 3) return close();
  return "retry" as const;
}

// ── The slice ────────────────────────────────────────────────────────────────────────────────────────────────────────
export async function workdaySlice(budgetMs = 80_000, deps: Deps = defaultDeps, entries: readonly string[] = WORKDAY_SITES) {
  const start = Date.now();
  const deadline = start + budgetMs;
  const sites = entries.map(parseSite);
  const byKey = new Map(sites.map((s) => [s.key, s]));
  const state = await prisma.techCrawlState.upsert({ where: { source: STATE_ID }, create: { source: STATE_ID }, update: {} });
  const report = { scanning: false, sites: 0, failed: 0, listed: 0, newPostings: 0, missing: 0, confirmed: 0, closed: 0, details: 0, added: 0, linked: 0, copies: 0, skipped: 0, passDone: false };

  // A. List scan: continue a pass in progress, or start one when the last finished LIST_EVERY_MS ago.
  let cursor = state.cursor % Math.max(1, sites.length);
  const due = cursor > 0 || !state.lastPassAt || start - state.lastPassAt.getTime() >= LIST_EVERY_MS;
  let passes = state.passes;
  let lastPassAt = state.lastPassAt;
  if (due && sites.length) {
    report.scanning = true;
    const robots = new Map<string, string | null>();
    const todo = sites.slice(cursor);
    const results: ScanResult[] = [];
    // A big site takes up to ~40 s (1 request per second per host): stop starting sites 30 s before the end.
    const done = await lanes(todo, deadline - 30_000, async (s) => { results.push(await scanSite(s, deps, robots)); });
    cursor += done;
    report.sites = results.length;
    report.failed = results.filter((r) => !r.ok).length;
    report.listed = results.reduce((n, r) => n + r.listed, 0);
    report.newPostings = results.reduce((n, r) => n + r.added, 0);
    report.missing = results.reduce((n, r) => n + r.missing, 0);
    if (cursor >= sites.length) { cursor = 0; passes++; lastPassAt = new Date(); report.passDone = true; }
  }
  await prisma.techCrawlState.update({ where: { source: STATE_ID }, data: { cursor, passes, lastPassAt, lastRunAt: new Date() } });

  // Sites taken off the list (or never on it): their postings leave.
  const gone = (await prisma.workdayPosting.groupBy({ by: ["site"], where: { state: { not: "closed" } } })).map((g) => g.site).filter((k) => !byKey.has(k));
  for (const k of gone) report.closed += await dropSite(k, new Date());

  // B. Confirm the roles a complete scan missed.
  if (Date.now() < deadline) {
    const toCheck = (await prisma.workdayPosting.findMany({ where: { state: "stored", checkAt: { not: null } }, select: { id: true, site: true, path: true, externalId: true, missCount: true }, orderBy: { checkAt: "asc" }, take: 1500 }));
    await tenantLanes(toCheck, deadline, async (p) => {
      const out = await confirmPosting(p, byKey.get(p.site)!, deps);
      report.confirmed++;
      if (out === "closed") report.closed++;
    });
  }
  // C. Details of new roles.
  if (Date.now() < deadline) {
    // Up to 80 per employer, so every lane has an employer of its own even when a few big employers hold most of the queue.
    const pending = await prisma.$queryRaw<{ id: string; site: string; path: string }[]>`
      SELECT id, site, path FROM (
        SELECT id, site, path, ROW_NUMBER() OVER (PARTITION BY SUBSTRING_INDEX(site, '/', 1) ORDER BY firstSeenAt) AS rn
        FROM WorkdayPosting WHERE state = 'pending'
      ) q WHERE rn <= 80 LIMIT 6000`;
    await tenantLanes(pending, deadline, async (p) => {
      const out = await storePosting(p, byKey.get(p.site)!, deps);
      report.details++;
      if (out === "added") report.added++;
      else if (out === "linked") report.linked++;
      else if (out === "copy") report.copies++;
      else if (out === "skipped") report.skipped++;
    });
  }
  return report;
}

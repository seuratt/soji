import { createHash } from "node:crypto";
import { Prisma } from "@/generated/prisma-world";
import { prisma } from "@/lib/prisma";
import { wdb } from "./db";
import { dedupKeyOf, gunz, gz, primaryCountry, qualified, worldDbFull, type WorkMode } from "./store";
import { isRealRole, techSlug, TECH_JOBS_OPT_OUT } from "@/lib/tech-jobs/crawl";
import { areaOf, regionsOf } from "@/lib/tech-jobs/classify";
import { wordCount } from "@/lib/tech-jobs/text";
import { summaryOf } from "@/lib/tech-jobs/queries";
import { sameDescription, variantList, type Variant } from "@/lib/tech-jobs/clones";
import { mergeCountries } from "@/lib/cv/market/eligibility";
import { defaultDeps, placeLabel, workdayBaseTitle, type Deps } from "@/lib/tech-jobs/workday/sync";
import { listHead, listUnits, parseSite, readDetail, readUnit, siteAllowed, type WorkdayRole, type WorkdaySite } from "@/lib/tech-jobs/workday/reader";
import { WORLD_WORKDAY_SITES } from "@/lib/tech-jobs/workday/world-sites";
import { roleSignals } from "./signals";
import { afterWorldWrite, appFacetsFor } from "./app-facets";

/**
 * Workday for Worldwide Jobs: every work mode on every career site found (world-sites.ts), same cycle as the remote reader
 * (sync.ts): the full list every LIST_EVERY_MS, one detail read per new posting, one detail read to confirm a posting that left.
 * Differences: a big site's list takes many requests (1 per second per host), so a site's read stops at the end of a slice and
 * continues in the next one (progress in WorldCrawlState `wd:<site>`); postings Tech & Startups already holds as remote roles
 * are marked `remote` and never read again here.
 */
export const LIST_EVERY_MS = 44 * 3_600_000;
/** Different employers in parallel (each employer's host still gets one request per second). */
const LANES = 16;
const STATE_PREFIX = "wd:";

/** WorldCrawlState id of one site's list read (the column holds 32 characters). */
export const siteStateId = (site: string) => `${STATE_PREFIX}${createHash("sha1").update(site).digest("hex").slice(0, 29)}`;
const postingKey = (site: string, path: string) => createHash("sha1").update(`${site}${path}`).digest("hex");
const chunks = <T,>(xs: T[], n = 500) => Array.from({ length: Math.ceil(xs.length / n) }, (_, i) => xs.slice(i * n, i * n + n));
const log = (msg: string, e: unknown) => console.error(`[world-workday] ${msg}`, e instanceof Error ? e.message.slice(0, 200) : "error");

async function lanes<T>(items: T[], deadline: number, work: (item: T) => Promise<void>): Promise<number> {
  let next = 0;
  let done = 0;
  await Promise.all(Array.from({ length: LANES }, async () => {
    while (next < items.length && Date.now() < deadline) {
      const item = items[next++];
      try { await work(item); } catch (e) { log("item failed", e); }
      done++;
    }
  }));
  return done;
}

/** One employer per lane at a time (one host, one request per second; no two lanes creating the same role). */
async function tenantLanes<T extends { site: string }>(items: T[], deadline: number, work: (item: T) => Promise<void>) {
  const by = new Map<string, T[]>();
  for (const it of items) { const t = it.site.split("/")[0]; (by.get(t) ?? by.set(t, []).get(t)!).push(it); }
  await lanes([...by.values()], deadline, async (q) => {
    for (const it of q) {
      if (Date.now() >= deadline) return;
      try { await work(it); } catch (e) { log("item failed", e); }
    }
  });
}

/** Postings read per employer in one slice (its host gets one request per second). */
const PENDING_PER_TENANT = 80;

/**
 * New postings, one employer per lane, each site's newest first. Every site is asked for its own few rows when a lane reaches
 * it: ranking all pending postings in one query read the whole table (over 15 s at 330 000 pending, limit 2 s) and no new
 * Workday role was stored (2026-12-22). Employers go in a new random order each slice, so all get their turn.
 */
export async function pendingLanes(sites: readonly WorkdaySite[], deadline: number, work: (p: { id: string; site: string; path: string }) => Promise<void>, random: () => number = Math.random) {
  const tenants = new Map<string, string[]>();
  for (const s of sites) { const t = s.key.split("/")[0]; (tenants.get(t) ?? tenants.set(t, []).get(t)!).push(s.key); }
  const order = [...tenants.values()].map((keys) => ({ keys, r: random() })).sort((a, b) => a.r - b.r).map((x) => x.keys);
  await lanes(order, deadline, async (keys) => {
    let left = PENDING_PER_TENANT;
    for (const site of keys) {
      if (left <= 0 || Date.now() >= deadline) return;
      const rows = await wdb().worldWorkdayPosting.findMany({ where: { site, state: "pending" }, select: { id: true, site: true, path: true }, orderBy: { firstSeenAt: "desc" }, take: left });
      left -= rows.length;
      for (const p of rows) {
        if (Date.now() >= deadline) return;
        try { await work(p); } catch (e) { log("item failed", e); }
      }
    }
  });
}

// ── A. List read, resumable ──────────────────────────────────────────────────────────────────────────────────────────
export type ScanStep = { site: string; ok: boolean; reason?: string; units: number; listed: number; added: number; finished: boolean; missing: number };

/**
 * Continues (or starts) one site's list read until the deadline. Every posting seen gets lastSeenAt = the read's start time;
 * when the last unit is done and the read saw at least 90% of the site's roles, stored postings not seen become `checkAt`.
 */
export async function scanStep(s: WorkdaySite, deps: Deps, robotsCache: Map<string, string | null>, deadline: number, now = new Date()): Promise<ScanStep> {
  const db = wdb();
  const base = { site: s.key, units: 0, listed: 0, added: 0, finished: false, missing: 0 };
  if (!robotsCache.has(s.host)) robotsCache.set(s.host, await deps.robots(s.host));
  const txt = robotsCache.get(s.host);
  if (txt === null || txt === undefined) return { ...base, ok: false, reason: "robots unreachable" };
  if (!siteAllowed(txt, s) || TECH_JOBS_OPT_OUT.includes(`workday:${s.key}`)) {
    // Checked again with the next list cycle, not every slice.
    const id = siteStateId(s.key);
    await db.worldCrawlState.upsert({ where: { source: id }, create: { source: id, lastPassAt: now }, update: { cursor: 0, lastPassAt: now } });
    return { ...base, ok: false, reason: "disallowed", finished: true, missing: await dropSite(s.key, now) };
  }
  const head = await listHead(s, deps.fetch);
  if (!head.ok) return { ...base, ok: false, reason: head.reason };
  const units = listUnits(head.total, head.facets);
  const stateId = siteStateId(s.key);
  const st = await db.worldCrawlState.upsert({ where: { source: stateId }, create: { source: stateId, lastRunAt: now }, update: {} });
  let cursor = st.cursor;
  // A fresh read starts its clock now; a read in progress keeps the time it started.
  const startedAt = cursor > 0 && st.lastRunAt ? st.lastRunAt : now;
  if (cursor === 0) await db.worldCrawlState.update({ where: { source: st.source }, data: { lastRunAt: startedAt } });

  let listed = 0, added = 0, done = 0;
  while (cursor < units.length && Date.now() < deadline) {
    const items = await readUnit(s, units[cursor], deps.fetch);
    if (!items) return { ...base, ok: false, reason: "page failed", units: done, listed, added };
    cursor++; done++;
    if (!items.length) continue;
    listed += items.length;
    added += await recordListed(s.key, items, startedAt);
    await db.worldCrawlState.update({ where: { source: st.source }, data: { cursor } });
  }
  if (cursor < units.length) return { ...base, ok: true, units: done, listed, added };

  // Read finished: postings not seen since it started left the list (only trusted when the read saw ≥90% of the roles).
  const seen = await db.worldWorkdayPosting.count({ where: { site: s.key, lastSeenAt: { gte: startedAt } } });
  const expected = units.length ? Math.min(head.total, units.length * 20) : 0;
  let missing = 0;
  if (seen >= expected * 0.9) {
    const gone = await db.worldWorkdayPosting.findMany({ where: { site: s.key, lastSeenAt: { lt: startedAt }, state: { not: "closed" } }, select: { id: true, state: true } });
    for (const c of chunks(gone.filter((g) => g.state !== "stored").map((g) => g.id))) await db.worldWorkdayPosting.updateMany({ where: { id: { in: c } }, data: { state: "closed", checkAt: null } });
    for (const c of chunks(gone.filter((g) => g.state === "stored").map((g) => g.id))) await db.worldWorkdayPosting.updateMany({ where: { id: { in: c } }, data: { missCount: { increment: 1 }, checkAt: now } });
    missing = gone.length;
  }
  await db.worldCrawlState.update({ where: { source: st.source }, data: { cursor: 0, passes: { increment: 1 }, lastPassAt: now } });
  return { ...base, ok: true, units: done, listed, added, finished: true, missing };
}

/** Saves one page of a list read: new postings (pending, or `remote` when Tech & Startups holds them), seen ones refreshed. */
async function recordListed(site: string, items: { path: string; title: string }[], seenAt: Date): Promise<number> {
  const db = wdb();
  const byKey = new Map(items.map((p) => [postingKey(site, p.path), p]));
  const keys = [...byKey.keys()];
  const known = await db.worldWorkdayPosting.findMany({ where: { key: { in: keys } }, select: { id: true, key: true, state: true, externalId: true } });
  const knownKeys = new Set(known.map((k) => k.key));
  const fresh = keys.filter((k) => !knownKeys.has(k));
  // Tech & Startups' remote reader uses the same key: a posting it stored is a remote role with its own page already.
  const remote = new Set(fresh.length ? (await prisma.workdayPosting.findMany({ where: { key: { in: fresh }, state: "stored" }, select: { key: true } })).map((r) => r.key) : []);
  if (fresh.length) {
    await db.worldWorkdayPosting.createMany({
      data: fresh.map((k) => ({ key: k, site, path: byKey.get(k)!.path.slice(0, 600), title: byKey.get(k)!.title.slice(0, 300), state: remote.has(k) ? "remote" : "pending", firstSeenAt: seenAt, lastSeenAt: seenAt })),
      skipDuplicates: true,
    });
  }
  if (known.length) {
    await db.worldWorkdayPosting.updateMany({ where: { id: { in: known.map((k) => k.id) } }, data: { lastSeenAt: seenAt, missCount: 0, checkAt: null } });
    const back = known.filter((k) => k.state === "closed").map((k) => k.id);
    if (back.length) await db.worldWorkdayPosting.updateMany({ where: { id: { in: back } }, data: { state: "pending" } });
    const live = [...new Set(known.filter((k) => k.state === "stored" && k.externalId).map((k) => k.externalId!))];
    if (live.length) await db.worldJob.updateMany({ where: { externalId: { in: live }, closedAt: null }, data: { lastSeenAt: seenAt, missCount: 0 } });
  }
  return fresh.length;
}

/** robots.txt now disallows the site (or it left the list): its roles leave. */
async function dropSite(site: string, now: Date): Promise<number> {
  const db = wdb();
  const postings = await db.worldWorkdayPosting.findMany({ where: { site, state: { not: "closed" } }, select: { id: true, path: true, state: true, externalId: true } });
  for (const p of postings) if (p.state === "stored" && p.externalId) await detach(p.id, p.externalId, p.path, now);
  for (const c of chunks(postings.map((p) => p.id))) await db.worldWorkdayPosting.updateMany({ where: { id: { in: c } }, data: { state: "closed", checkAt: null } });
  return postings.length;
}

// ── Roles ────────────────────────────────────────────────────────────────────────────────────────────────────────────
/** "Lisbon, Portugal +2" for a role with several locations; the location as written for one. */
export const worldLocationLine = (locations: string[]) =>
  (locations.length <= 1 ? locations[0] ?? "" : `${placeLabel(locations[0])} +${locations.length - 1}`).slice(0, 300);

const asCountries = (v: Prisma.JsonValue): string[] | "worldwide" => {
  const a = Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : [];
  return a.includes("worldwide") ? "worldwide" : a;
};

function roleFields(role: WorkdayRole, site: string, title: string, now: Date) {
  const countries = role.countries === "worldwide" ? ["worldwide"] : role.countries;
  const location = worldLocationLine(role.locations);
  const mode = role.workMode as WorkMode;
  return {
    source: "workday", board: site.slice(0, 120), company: role.company.slice(0, 160), title: title.slice(0, 300), url: role.url.slice(0, 1000),
    applyUrl: null, location, countries, country: primaryCountry(countries), regions: regionsOf(countries), workMode: mode, area: areaOf(title),
    summary: summaryOf(role.description).slice(0, 220), descZ: gz(role.description), words: wordCount(role.description), salary: null,
    ...roleSignals(role.description, { country: primaryCountry(countries), workMode: mode }),
    ...appFacetsFor({ title, company: role.company, description: role.description, location, country: primaryCountry(countries), workMode: mode }),
    techSlug: null, dedupKey: dedupKeyOf(role.company, title, location, mode), postedAt: role.postedAt ? new Date(role.postedAt) : null,
    lastSeenAt: now, missCount: 0, closedAt: null,
  };
}

const squash = (x: string) => x.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, " ").trim();

/** An open role of the same employer and work mode that this posting copies (same title without the place, similar text). */
async function findCopy(role: WorkdayRole, tenant: string) {
  const base = workdayBaseTitle(role.title, role.locations);
  const rows = await wdb().worldJob.findMany({
    where: { source: "workday", board: { startsWith: `${tenant}/` }, closedAt: null, workMode: role.workMode, techSlug: null, title: { startsWith: base.slice(0, 60) } },
    select: { id: true, externalId: true, title: true, location: true, countries: true, url: true, variants: true, descZ: true },
    take: 20,
  });
  return rows.find((r) => squash(workdayBaseTitle(r.title, [r.location])) === squash(base) && sameDescription(gunz(r.descZ), role.description)) ?? null;
}

type CopyRow = NonNullable<Awaited<ReturnType<typeof findCopy>>>;
const variantOf = (location: string, countries: string[] | "worldwide", url: string): Variant => ({ location: location.slice(0, 120), countries: countries === "worldwide" ? ["worldwide"] : countries, url, applyUrl: null });

function fromVariants(variants: Variant[]) {
  const countries = mergeCountries(variants.map((v) => (v.countries.includes("worldwide") ? "worldwide" : v.countries)));
  const list = countries === "worldwide" ? ["worldwide"] : countries;
  const places = [...new Set(variants.map((v) => v.location).filter(Boolean))];
  const location = places.length <= 3 ? places.join(", ") : `${places.slice(0, 3).join(", ")} +${places.length - 3}`;
  return { countries: list, country: primaryCountry(list), regions: regionsOf(list), location: location.slice(0, 300) };
}

async function addCopy(job: CopyRow, role: WorkdayRole, now: Date) {
  const current = variantList(job.variants);
  const variants = current.length ? current : [variantOf(placeLabel(job.location), asCountries(job.countries), job.url)];
  if (!variants.some((v) => v.url === role.url)) variants.push(variantOf(role.locations.map(placeLabel).join(", "), role.countries, role.url));
  variants.sort((a, b) => a.location.localeCompare(b.location));
  await wdb().worldJob.update({
    where: { id: job.id },
    data: { title: workdayBaseTitle(job.title, [job.location]).slice(0, 300), variants: variants as unknown as Prisma.InputJsonValue, ...fromVariants(variants), lastSeenAt: now, missCount: 0 },
  });
  await afterWorldWrite([job.id]);
}

/** A posting left: its role closes when no other live posting holds it; otherwise only its location leaves the role. */
async function detach(postingId: string, externalId: string, path: string, now: Date) {
  const db = wdb();
  const others = await db.worldWorkdayPosting.count({ where: { externalId, state: "stored", id: { not: postingId } } });
  const job = await db.worldJob.findUnique({ where: { externalId }, select: { id: true, url: true, variants: true, closedAt: true } });
  if (!job || job.closedAt) return;
  if (others === 0) { await db.worldJob.update({ where: { id: job.id }, data: { closedAt: now, missCount: 2 } }); return; }
  const variants = variantList(job.variants).filter((v) => !v.url.endsWith(path));
  if (!variants.length) return;
  const main = job.url.endsWith(path) ? { url: variants[0].url.slice(0, 1000) } : {};
  await db.worldJob.update({ where: { id: job.id }, data: { ...main, variants: variants.length > 1 ? (variants as unknown as Prisma.InputJsonValue) : Prisma.DbNull, ...fromVariants(variants) } });
  await afterWorldWrite([job.id]);
}

export type DetailOutcome = "added" | "linked" | "copy" | "duplicate" | "remote" | "skipped" | "gone" | "retry" | "full";

/** One pending posting: read its detail once and store the role. */
export async function storeWorldPosting(p: { id: string; site: string; path: string }, s: WorkdaySite, deps: Deps, now = new Date()): Promise<DetailOutcome> {
  const db = wdb();
  const set = (data: Prisma.WorldWorkdayPostingUpdateInput) => db.worldWorkdayPosting.update({ where: { id: p.id }, data });
  const r = await readDetail(s, p.path, deps.fetch);
  if (r.kind === "gone") { await set({ state: "closed" }); return "gone"; }
  if (r.kind === "error") {
    if (r.status === 429 || r.status >= 500 || r.status === 0) return "retry";
    await set({ state: "skipped" });
    return "skipped";
  }
  const role = r.role;
  if (!role.title || !isRealRole(role.title) || !qualified(role.title) || !role.description) { await set({ state: "skipped" }); return "skipped"; }
  // Remote roles Tech & Startups already shows keep their page there.
  if (role.workMode === "remote" && (await prisma.techJob.findUnique({ where: { externalId: role.externalId }, select: { closedAt: true } }))?.closedAt === null) {
    await set({ state: "remote", externalId: role.externalId });
    return "remote";
  }
  const link = (externalId: string) => set({ state: "stored", externalId, checkAt: null, missCount: 0 });

  const same = await db.worldJob.findUnique({ where: { externalId: role.externalId }, select: { id: true, closedAt: true } });
  if (same) {
    if (same.closedAt) {
      // A reopened role: its postings were purged when it closed.
      await db.worldJob.update({ where: { id: same.id }, data: { ...roleFields(role, p.site, role.title, now), variants: Prisma.DbNull } });
      await afterWorldWrite([same.id]);
    }
    else await db.worldJob.update({ where: { id: same.id }, data: { lastSeenAt: now, missCount: 0 } });
    await link(role.externalId);
    return "linked";
  }
  const copy = await findCopy(role, s.tenant.toLowerCase());
  if (copy) { await addCopy(copy, role, now); await link(copy.externalId); return "copy"; }
  const fields = roleFields(role, p.site, role.title, now);
  // The same role from another source or board (company + title + place + work mode): stored once.
  const twin = await db.worldJob.findFirst({ where: { dedupKey: fields.dedupKey, closedAt: null }, select: { id: true, externalId: true } });
  if (twin) { await db.worldJob.update({ where: { id: twin.id }, data: { lastSeenAt: now, missCount: 0 } }); await set({ state: "skipped", externalId: twin.externalId }); return "duplicate"; }
  // Database near its cap: the posting waits (pending) until there is room (a second database, or roles closing).
  if (await worldDbFull()) return "full";
  try {
    const made = await db.worldJob.create({ data: { externalId: role.externalId, slug: techSlug(role.title, role.company, role.externalId), firstSeenAt: now, ...fields }, select: { id: true } });
    await afterWorldWrite([made.id]);
  } catch (e) {
    if (!(e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002")) throw e;
    await link(role.externalId);
    return "linked";
  }
  await link(role.externalId);
  return "added";
}

/** A stored posting a finished read missed: one detail read decides. */
export async function confirmWorldPosting(p: { id: string; site: string; path: string; externalId: string | null; missCount: number }, s: WorkdaySite, deps: Deps, now = new Date()) {
  const db = wdb();
  const r = await readDetail(s, p.path, deps.fetch);
  const close = async () => {
    if (p.externalId) await detach(p.id, p.externalId, p.path, now);
    await db.worldWorkdayPosting.update({ where: { id: p.id }, data: { state: "closed", checkAt: null } });
    return "closed" as const;
  };
  if (r.kind === "gone") return close();
  if (r.kind === "open") return p.missCount >= 2 ? close() : (await db.worldWorkdayPosting.update({ where: { id: p.id }, data: { checkAt: null } }), "kept" as const);
  if (p.missCount >= 3) return close();
  return "retry" as const;
}

// ── The slice ────────────────────────────────────────────────────────────────────────────────────────────────────────
/**
 * One cron call. List reads get the first 45% of the time while new postings wait for their detail (all of it otherwise),
 * then confirmations, then details.
 */
export async function worldWorkdaySlice(budgetMs = 80_000, deps: Deps = defaultDeps, entries: readonly string[] = WORLD_WORKDAY_SITES) {
  const db = wdb();
  const start = Date.now();
  const deadline = start + budgetMs;
  const sites = entries.map(parseSite);
  const byKey = new Map(sites.map((s) => [s.key, s]));
  const report = { sitesRead: 0, sitesFinished: 0, failed: 0, disallowed: 0, units: 0, listed: 0, newPostings: 0, missing: 0, confirmed: 0, closed: 0, details: 0, added: 0, linked: 0, copies: 0, duplicates: 0, remote: 0, skipped: 0, full: false };

  // Sites due: a read in progress, never read, or last finished LIST_EVERY_MS ago.
  const states = new Map((await db.worldCrawlState.findMany({ where: { source: { startsWith: STATE_PREFIX } } })).map((s) => [s.source, s]));
  const stateOf = (s: WorkdaySite) => states.get(siteStateId(s.key));
  // Reads in progress first, so a big site finishes before new ones start.
  const due = sites.filter((s) => {
    const st = stateOf(s);
    return !st || st.cursor > 0 || !st.lastPassAt || start - st.lastPassAt.getTime() >= LIST_EVERY_MS;
  }).sort((a, b) => (stateOf(b)?.cursor ?? 0) - (stateOf(a)?.cursor ?? 0));
  // One row is enough to know: counting them all took over the site user's 2 s limit (2026-12-22).
  const waiting = await db.worldWorkdayPosting.findFirst({ where: { state: "pending" }, select: { id: true } });
  const scanUntil = waiting ? start + budgetMs * 0.45 : deadline;
  if (due.length) {
    const robots = new Map<string, string | null>();
    const steps: ScanStep[] = [];
    await lanes(due, scanUntil - 3_000, async (s) => { steps.push(await scanStep(s, deps, robots, scanUntil)); });
    report.sitesRead = steps.length;
    report.sitesFinished = steps.filter((x) => x.finished).length;
    report.failed = steps.filter((x) => !x.ok && x.reason !== "disallowed").length;
    report.disallowed = steps.filter((x) => x.reason === "disallowed").length;
    report.units = steps.reduce((n, x) => n + x.units, 0);
    report.listed = steps.reduce((n, x) => n + x.listed, 0);
    report.newPostings = steps.reduce((n, x) => n + x.added, 0);
    report.missing = steps.reduce((n, x) => n + x.missing, 0);
  }

  // Sites taken off the list: their postings leave.
  // DISTINCT on the site index alone (one entry per site): the old groupBy filtered on state and read every posting, over the
  // site user's 2 s limit at today's size (2026-12-17). dropSite then reads only the postings of a site that left the list.
  const sitesStored = await db.$queryRaw<{ site: string }[]>`SELECT DISTINCT site FROM WorldWorkdayPosting`;
  const gone = sitesStored.map((g) => g.site).filter((k) => !byKey.has(k));
  for (const k of gone) report.closed += await dropSite(k, new Date());

  if (Date.now() < deadline) {
    const toCheck = await db.worldWorkdayPosting.findMany({ where: { state: "stored", checkAt: { not: null } }, select: { id: true, site: true, path: true, externalId: true, missCount: true }, orderBy: { checkAt: "asc" }, take: 1500 });
    await tenantLanes(toCheck.filter((p) => byKey.has(p.site)), deadline, async (p) => {
      const out = await confirmWorldPosting(p, byKey.get(p.site)!, deps);
      report.confirmed++;
      if (out === "closed") report.closed++;
    });
  }
  report.full = await worldDbFull();
  if (Date.now() < deadline && !report.full) {
    await pendingLanes(sites, deadline, async (p) => {
      const out = await storeWorldPosting(p, byKey.get(p.site)!, deps);
      report.details++;
      if (out === "added") report.added++;
      else if (out === "linked") report.linked++;
      else if (out === "copy") report.copies++;
      else if (out === "duplicate") report.duplicates++;
      else if (out === "remote") report.remote++;
      else if (out === "skipped") report.skipped++;
    });
  }
  return report;
}

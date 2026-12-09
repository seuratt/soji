import { getJobStats } from "@/lib/jobs";
import { prisma } from "@/lib/prisma";
import { getTechSettings } from "@/lib/tech-jobs/settings";
import { worldEnabled } from "@/lib/world/db";
import { openWorldCountCached, worldOwnOpenCached, type WorldOwnOpen } from "@/lib/world/queries";

/**
 * Onda 2 (Pedro 2026-12-08) · ONE daily summary of the site's open roles, read by every page that shows a count (home, its
 * three doors, /pro, /about, CV Review, llms.txt), so no two pages show different numbers taken at different times.
 *
 *   ai     open AI-training roles on the job board (site DB, the same rule as the lists: publicJobWhere).
 *   tech   open Tech & Startups roles (site DB), null while the section is not public.
 *   world  open Worldwide roles of the section's own: the Tech & Startups mirrors are left out, so a Tech role is never counted
 *          twice. NEVER counted in a request on the VPS store: the `snap:ownOpen` row (scripts/world-snapshots.ts), or, before
 *          that row exists, the cached whole-section count minus the open Tech roles (every open Tech role has one mirror).
 *          null while the section is off.
 *   total  ai + tech + world.
 *
 * Kept as one AppSetting row (`site_numbers`) with the time it was taken; computed again on the first read of a new day
 * (Europe/Lisbon). A summary missing a section that is on (a database blip) is retried after 10 minutes and never replaces a
 * complete one: the pages keep the last complete summary, with its own time.
 */
export type SiteNumbers = {
  /** When the summary was taken (ISO). */
  at: string;
  ai: number;
  tech: number | null;
  world: number | null;
  total: number;
  /** A section that is on could not be read. */
  partial: boolean;
  /** Worldwide came from the cached section count minus the Tech mirrors (no `snap:ownOpen` row yet). */
  worldEstimate?: boolean;
};

export const SITE_NUMBERS_KEY = "site_numbers";
export const PARTIAL_RETRY_MS = 10 * 60_000;
const MEMORY_MS = 60_000;
export const NUMBERS_TZ = "Europe/Lisbon";

/** The calendar day (YYYY-MM-DD) in Lisbon: the summary is taken once per day. */
export const lisbonDay = (d: Date) => new Intl.DateTimeFormat("en-CA", { timeZone: NUMBERS_TZ, year: "numeric", month: "2-digit", day: "2-digit" }).format(d);

/** Is a new summary due? None yet, taken on an earlier day, or partial and older than PARTIAL_RETRY_MS. */
export function needsRefresh(n: SiteNumbers | null, now: Date): boolean {
  if (!n) return true;
  const at = new Date(n.at);
  if (Number.isNaN(at.getTime())) return true;
  if (lisbonDay(at) !== lisbonDay(now)) return true;
  return n.partial && now.getTime() - at.getTime() > PARTIAL_RETRY_MS;
}

/** Worldwide's own open roles: the snapshot row, else the cached section count minus the Tech mirrors, else unknown. */
export function worldOwn(own: WorldOwnOpen | null, sectionTotal: number | null, techOpen: number | null): { n: number | null; estimate: boolean } {
  if (own && Number.isFinite(own.n)) return { n: own.n, estimate: false };
  if (sectionTotal != null && techOpen != null) return { n: Math.max(0, sectionTotal - techOpen), estimate: true };
  return { n: null, estimate: false };
}

/** The summary from its parts. `null` for a section that is on = could not be read (partial). */
export function sumNumbers(p: { ai: number | null; tech: number | null; world: number | null; techOn: boolean; worldOn: boolean; worldEstimate?: boolean }, at: Date): SiteNumbers {
  const tech = p.techOn ? p.tech : null;
  const world = p.worldOn ? p.world : null;
  const partial = p.ai == null || (p.techOn && p.tech == null) || (p.worldOn && p.world == null);
  const ai = p.ai ?? 0;
  return { at: at.toISOString(), ai, tech, world, total: ai + (tech ?? 0) + (world ?? 0), partial, ...(p.worldEstimate && world != null ? { worldEstimate: true } : {}) };
}

/** Which summary to keep: a partial one never replaces a complete one of the same day. */
export function keepBetter(prev: SiteNumbers | null, next: SiteNumbers, now: Date): SiteNumbers {
  if (!prev || !next.partial || prev.partial) return next;
  return lisbonDay(new Date(prev.at)) === lisbonDay(now) || next.total < prev.total ? prev : next;
}

async function compute(now: Date): Promise<SiteNumbers> {
  const worldOn = worldEnabled();
  const [techOn, ai, techOpen, own, section] = await Promise.all([
    getTechSettings().then((s) => s.publicOn).catch(() => false),
    getJobStats().then((s) => s.activeJobs).catch(() => null),
    prisma.techJob.count({ where: { closedAt: null } }).catch(() => null),
    worldOn ? worldOwnOpenCached().catch(() => null) : Promise.resolve(null),
    worldOn ? openWorldCountCached().catch(() => null) : Promise.resolve(null),
  ]);
  const w = worldOwn(own, section, techOpen);
  return sumNumbers({ ai, tech: techOpen, world: w.n, techOn, worldOn, worldEstimate: w.estimate }, now);
}

function parse(raw: string | null | undefined): SiteNumbers | null {
  if (!raw) return null;
  try {
    const v = JSON.parse(raw) as SiteNumbers;
    return typeof v?.at === "string" && Number.isFinite(v.total) ? v : null;
  } catch {
    return null;
  }
}

async function readStored(): Promise<SiteNumbers | null> {
  const row = await prisma.appSetting.findUnique({ where: { key: SITE_NUMBERS_KEY } }).catch(() => null);
  return parse(row?.value);
}

let memo: { at: number; v: SiteNumbers | null } | null = null;
/** When this process last computed a summary: a failed or partial try waits PARTIAL_RETRY_MS before the next one. */
let lastTry = 0;
let running: Promise<SiteNumbers | null> | null = null;

/** The current summary (null only when nothing could ever be read). */
export async function getSiteNumbers(now = new Date()): Promise<SiteNumbers | null> {
  const tried = now.getTime() - lastTry < PARTIAL_RETRY_MS;
  if (memo && Date.now() - memo.at < MEMORY_MS && (tried || !needsRefresh(memo.v, now))) return memo.v;
  const stored = await readStored();
  if (!needsRefresh(stored, now) || (tried && stored)) {
    memo = { at: Date.now(), v: stored };
    return stored;
  }
  running ??= (async () => {
    lastTry = now.getTime();
    try {
      const next = keepBetter(stored, await compute(now), now);
      if (next !== stored && (next.total > 0 || !stored)) {
        const value = JSON.stringify(next);
        await prisma.appSetting.upsert({ where: { key: SITE_NUMBERS_KEY }, create: { key: SITE_NUMBERS_KEY, value }, update: { value } }).catch((e) => {
          console.error("[site-numbers] save failed", e instanceof Error ? e.message.slice(0, 120) : e);
        });
      }
      memo = { at: Date.now(), v: next };
      return next;
    } catch (e) {
      console.error("[site-numbers] compute failed", e instanceof Error ? e.message.slice(0, 120) : e);
      memo = { at: Date.now(), v: stored };
      return stored;
    } finally {
      running = null;
    }
  })();
  return running;
}

/** Tests only. */
export function resetSiteNumbersMemo() {
  memo = null;
  running = null;
  lastTry = 0;
}

/** "09/12 14:05" in Lisbon time: the "Atualizado a DD/MM HH:MM" line of every number. */
export function updatedStamp(at: string): string {
  const parts = new Intl.DateTimeFormat("en-GB", { timeZone: NUMBERS_TZ, day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).formatToParts(new Date(at));
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? "";
  return `${get("day")}/${get("month")} ${get("hour")}:${get("minute")}`;
}

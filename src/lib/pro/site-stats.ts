import { getJobStats, getNewJobCount } from "@/lib/jobs";
import { prisma } from "@/lib/prisma";
import { getTechSettings } from "@/lib/tech-jobs/settings";
import { worldEnabled } from "@/lib/world/db";
import { openWorldCountCached } from "@/lib/world/queries";

/**
 * Whole-site figures for the /pro page (Pedro 2026-12-07: every kind of work, not only AI training).
 *   jobs:      open roles in AI jobs (site DB) + Tech & Startups (site DB, when public) + Worldwide (cached count only, never a
 *              live count on the world DB: those scans time out, MariaDB 1969).
 *   companies: distinct companies with open roles in AI jobs + Tech & Startups. Worldwide has no cheap company count, so this
 *              is a lower bound and is shown with "+".
 *   recent:    roles first seen in the last 7 days in AI jobs + Tech & Startups (same lower bound, shown with "+").
 * Kept 30 minutes in memory: /pro is rendered per request (seat counter) and these numbers move slowly.
 */
export type ProSiteStats = { jobs: number; companies: number; recent: number };

const TTL_MS = 30 * 60_000;
/** When the Worldwide count could not be read (cold cache, DB blip), retry soon instead of showing the small total for 30 min. */
const PARTIAL_TTL_MS = 2 * 60_000;
let memo: { at: number; v: ProSiteStats; ttl: number } | null = null;
let lastPartial = false;
let running: Promise<ProSiteStats> | null = null;

async function compute(now = new Date()): Promise<ProSiteStats> {
  const since = new Date(now.getTime() - 7 * 86_400_000);
  const techOn = await getTechSettings().then((s) => s.publicOn).catch(() => false);
  const [ai, aiRecent, techJobs, techCompanies, techRecent, world] = await Promise.all([
    getJobStats().catch(() => ({ activeJobs: 0, companies: 0 })),
    getNewJobCount(7, now).catch(() => 0),
    techOn ? prisma.techJob.count({ where: { closedAt: null } }).catch(() => 0) : 0,
    techOn ? prisma.techJob.groupBy({ by: ["company"], where: { closedAt: null } }).then((r) => r.length).catch(() => 0) : 0,
    techOn ? prisma.techJob.count({ where: { closedAt: null, firstSeenAt: { gte: since } } }).catch(() => 0) : 0,
    worldEnabled() ? openWorldCountCached().catch(() => null) : null,
  ]);
  lastPartial = worldEnabled() && world == null;
  return { jobs: ai.activeJobs + techJobs + (world ?? 0), companies: ai.companies + techCompanies, recent: aiRecent + techRecent };
}

export async function proSiteStats(): Promise<ProSiteStats> {
  if (memo && Date.now() - memo.at < memo.ttl) return memo.v;
  running ??= compute()
    .then((v) => {
      memo = { at: Date.now(), v, ttl: lastPartial ? PARTIAL_TTL_MS : TTL_MS };
      return v;
    })
    .finally(() => {
      running = null;
    });
  return memo ? memo.v : running;
}

/** Below this many companies the figure is left out (never a "3 companies" line). */
export const MIN_COMPANIES = 100;

/**
 * A figure rounded down and written short in the page's language ("7,8 M+", "23 mil+", "7.8M+"). "+" when it was rounded
 * down or is a lower bound. 0 gives null (left out).
 */
export function roughFigure(n: number, locale: string, lowerBound = false): string | null {
  if (!(n > 0)) return null;
  const step = n >= 1_000_000 ? 100_000 : n >= 10_000 ? 1_000 : n >= 1_000 ? 100 : 1;
  const r = Math.floor(n / step) * step;
  const text = new Intl.NumberFormat(locale === "pt" ? "pt-PT" : locale, { notation: "compact", maximumFractionDigits: 1, roundingMode: "trunc" }).format(r);
  // Compact notation drops digits (and lakh/crore steps differ from ours), so any compact figure gets "+".
  return r < n || n >= 1_000 || lowerBound ? `${text}+` : text;
}

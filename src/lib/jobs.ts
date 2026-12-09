import { prisma } from "./prisma";
import { classifyTitle } from "./job-taxonomy";
import { detectLanguages } from "./job-facets";
import { pickShowcase } from "./showcase";
import { memoizeAsync } from "./memo";

function withMeta<
  J extends { translations: { locale: string; title: string }[] },
>(job: J, locale: string) {
  const translation = pickTranslation(job.translations, locale) as J["translations"][number] | undefined;
  // Classify on the English title so taxonomy is stable across locales.
  const enTitle = job.translations.find((t) => t.locale === "en")?.title ?? translation?.title ?? "";
  const categories = classifyTitle(enTitle).map((c) => c.slug);
  const languages = detectLanguages(enTitle);
  return { ...job, translation, categories, languages, enTitle };
}

function pickTranslation<T extends { locale: string }>(
  translations: T[],
  locale: string,
) {
  return (
    translations.find((t) => t.locale === locale) ??
    translations.find((t) => t.locale === "en") ??
    translations[0]
  );
}

/**
 * SOJI Pro early access (spec 2026-11-12): a job with `publicAt` in the future is visible only inside SOJI Pro. Everything
 * public (site, feeds, sitemap, MCP, newsletter, alerts, free app plan) uses `publicJobWhere`. Null publicAt = public.
 */
export function openJobWhere(now = new Date()) {
  return { active: true, OR: [{ expiresAt: null }, { expiresAt: { gt: now } }], NOT: staleUnverifiedWhere(now) };
}

/**
 * Onda 1 (Pedro 2026-12-08): a Mercor role that no check has confirmed for STALE_AFTER_DAYS leaves every list and number.
 * Mercor collection paused on 2026-12-05, so its roles would otherwise keep showing as open. A role never verified counts
 * from the day it was added. `verifiedAt: { not: null }` keeps SQL NULL out of the NOT (NOT NULL would drop fresh rows).
 */
export const STALE_AFTER_DAYS = 7;
export const STALE_CHECKED_COMPANIES = ["Mercor", "mercor", "MERCOR"];
export function staleUnverifiedWhere(now = new Date()) {
  const cutoff = new Date(now.getTime() - STALE_AFTER_DAYS * 86_400_000);
  return {
    company: { in: STALE_CHECKED_COMPANIES },
    OR: [{ verifiedAt: null, createdAt: { lt: cutoff } }, { verifiedAt: { not: null, lt: cutoff } }],
  };
}
/** The same rule in code, for a job already loaded. */
export function isStaleUnverified(job: { company: string; verifiedAt?: Date | null; createdAt: Date }, now = new Date()) {
  if (!STALE_CHECKED_COMPANIES.includes(job.company)) return false;
  const last = job.verifiedAt ?? job.createdAt;
  return now.getTime() - last.getTime() > STALE_AFTER_DAYS * 86_400_000;
}
export function publicJobWhere(now = new Date()) {
  return { ...openJobWhere(now), AND: [{ OR: [{ publicAt: null }, { publicAt: { lte: now } }] }] };
}
/** Until when a job is Pro-only, or null when it is public. */
export const earlyUntil = (job: { publicAt?: Date | null }, now = new Date()) => (job.publicAt && job.publicAt > now ? job.publicAt : null);

/**
 * Open jobs. By default only public ones, and `createdAt` reads as the day the job went public, so "new this week", sorting
 * and feeds follow what the public saw. `{ early: true }` (SOJI Pro) also returns jobs still in early access.
 */
export async function getActiveJobs(locale: string, opts: { early?: boolean; source?: Pick<typeof prisma.job, "findMany"> } = {}) {
  const now = new Date();
  if (opts.source) return appReaderJobs(locale, opts.source, !!opts.early, now);
  const jobs = await prisma.job.findMany({
    where: opts.early ? openJobWhere(now) : publicJobWhere(now),
    include: { translations: true },
    orderBy: [{ featured: "desc" }, { createdAt: "desc" }],
  });

  return dedupeJobs(jobs.map((job) => ({ ...withMeta(job, locale), createdAt: job.publicAt && job.publicAt <= now ? job.publicAt : job.createdAt, addedAt: job.createdAt, earlyUntil: earlyUntil(job, now) })));
}

/**
 * One card per role (Onda 1, 2026-12-08: the same role showed twice). Two rows are the same role when they share the
 * application link, or the company, English title and location. The first one wins, so the query order decides
 * (featured, then newest).
 */
export function dedupeJobs<J extends { referralUrl: string; company: string; enTitle: string; location: string }>(jobs: J[]): J[] {
  const seen = new Set<string>();
  return jobs.filter((j) => {
    const norm = (x: string | null | undefined) => (x ?? "").trim().toLowerCase();
    const url = (j.referralUrl ?? "").trim();
    const keys = [...(url ? [`u:${url}`] : []), ...(norm(j.enTitle) ? [`t:${norm(j.company)}|${norm(j.enTitle)}|${norm(j.location)}`] : [])];
    if (keys.some((k) => seen.has(k))) return false;
    keys.forEach((k) => seen.add(k));
    return true;
  });
}

/**
 * The App reads jobs from the Supabase mirror, where egress is billed: only the page language and English, and no long
 * description (the job panel reads it for one role). `description` carries the summary so matching keeps a short text.
 * A full read with every language and description was ~18 MB; ~300 of them exceeded the monthly allowance (2026-11-25).
 */
async function appReaderJobs(locale: string, source: Pick<typeof prisma.job, "findMany">, early: boolean, now: Date) {
  const rows = await source.findMany({
    where: early ? openJobWhere(now) : publicJobWhere(now),
    include: { translations: { where: { locale: { in: [...new Set([locale, "en"])] } }, select: { id: true, jobId: true, locale: true, title: true, summary: true } } },
    orderBy: [{ featured: "desc" }, { createdAt: "desc" }],
  });
  type Full = Awaited<ReturnType<typeof prisma.job.findMany<{ include: { translations: true } }>>>[number];
  const jobs = rows.map((r) => ({ ...r, translations: r.translations.map((t) => ({ ...t, description: t.summary ?? "" })) })) as unknown as Full[];
  return dedupeJobs(jobs.map((job) => ({ ...withMeta(job, locale), createdAt: job.publicAt && job.publicAt <= now ? job.publicAt : job.createdAt, addedAt: job.createdAt, earlyUntil: earlyUntil(job, now) })));
}

type SlimJobs = Awaited<ReturnType<typeof appReaderJobs>>;
const slimByLocale = new Map<string, () => Promise<SlimJobs>>();

/**
 * The public catalogue per page language without descriptions (titles and summaries in that language and English only), kept
 * 5 minutes and shared. For pages that need cards, pay facts and eligibility but not full descriptions: AI job extras, pay by
 * country, glossary terms, "can I apply". ISR regenerations of many such pages then reuse one slim read instead of each loading
 * every job with every translation (QA D2 R-2, QA D5a F5-3).
 */
export function getSlimActiveJobs(locale: string): Promise<SlimJobs> {
  let get = slimByLocale.get(locale);
  if (!get) {
    get = memoizeAsync(() => appReaderJobs(locale, prisma.job, false, new Date()), 5 * 60_000);
    slimByLocale.set(locale, get);
  }
  return get();
}

export async function getShowcaseJobs(locale: string, limit = 6) {
  // The home page promises remote work, so on-site and hybrid roles stay out of the showcase.
  return pickShowcase((await getActiveJobs(locale)).filter((j) => j.remote), locale, limit);
}

export async function getJobStats() {
  const jobs = await prisma.job.findMany({
    where: publicJobWhere(),
    select: { company: true },
  });

  return {
    activeJobs: jobs.length,
    companies: new Set(jobs.map((j) => j.company)).size,
  };
}

/**
 * Public jobs that went public in the last `days` days (the /pro "new this week" figure). Not "re-checked": every open job is
 * re-checked daily, so that count always equalled the open-jobs count (council 2026-11-16).
 */
export async function getNewJobCount(days = 7, now = new Date()) {
  const since = new Date(now.getTime() - days * 86_400_000);
  return prisma.job.count({ where: { AND: [publicJobWhere(now), { OR: [{ publicAt: { gte: since } }, { publicAt: null, createdAt: { gte: since } }] }] } });
}

/** Public jobs added or re-checked as open in the last 30 days. */
export async function getRecentJobCount(now = new Date()) {
  const since = new Date(now.getTime() - 30 * 86_400_000);
  return prisma.job.count({ where: { ...publicJobWhere(now), OR: [{ createdAt: { gte: since } }, { verifiedAt: { gte: since } }] } });
}

export async function getJobBySlug(slug: string, locale: string) {
  const job = await prisma.job.findUnique({
    where: { slug },
    include: { translations: true },
  });
  if (!job) return null;
  const now = new Date();
  // Same shape as getActiveJobs. Callers on public pages must check `earlyUntil` (SOJI Pro early access).
  return { ...withMeta(job, locale), createdAt: job.publicAt && job.publicAt <= now ? job.publicAt : job.createdAt, addedAt: job.createdAt, earlyUntil: earlyUntil(job, now) };
}

export async function getRelatedJobs(
  currentSlug: string,
  company: string,
  locale: string,
  limit = 3,
  categories: string[] = [],
) {
  const jobs = await getActiveJobs(locale);
  const primary = categories[0];
  const score = (j: (typeof jobs)[number]) =>
    (primary && j.categories[0] === primary ? 4 : 0) +
    (j.categories.some((c) => categories.includes(c)) ? 2 : 0) +
    (j.company === company ? 1 : 0);
  return jobs
    .filter((j) => j.slug !== currentSlug)
    .map((j, i) => ({ j, i, s: score(j) }))
    .sort((a, b) => b.s - a.s || a.i - b.i)
    .slice(0, limit)
    .map((x) => x.j);
}

/** A job is open when active and not past its expiry date. */
export function isJobOpen(job: { active: boolean; expiresAt: Date | null }) {
  return job.active && (!job.expiresAt || job.expiresAt > new Date());
}

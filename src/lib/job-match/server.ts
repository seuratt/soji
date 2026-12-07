import { prisma } from "@/lib/prisma";
import { getJobBySlug, getSlimActiveJobs, isJobOpen } from "@/lib/jobs";
import { classifyTitle } from "@/lib/job-taxonomy";
import { detectLanguages } from "@/lib/job-facets";
import { canonicalCode } from "@/lib/location";
import { countryList, getTechJob } from "@/lib/tech-jobs/queries";
import { techLocation } from "@/lib/app/tech-feed";
import { regionsOf } from "@/lib/tech-jobs/classify";
import { getTechSettings } from "@/lib/tech-jobs/settings";
import { markWorldDown, worldEnabled } from "@/lib/world/db";
import { getWorldJob } from "@/lib/world/queries";
import type { JobSection } from "@/lib/job-extras/similar";
import type { CardJob, PoolJob } from "./score";

/**
 * Server reads for the match card. Budget (the world store went down twice on 2026-12-04/05):
 * - the role itself: one unique-key read (Job / TechJob / WorldJob by slug), kept 10 minutes per role, 2.5 s timeout;
 * - "X more jobs": only what SOJI Pro lists (SOJI roles + Tech & Startups), never the world store. SOJI roles come from the
 *   shared 5-minute slim list; Tech roles from one indexed read (closedAt, postedAt) of at most TECH_POOL rows per region,
 *   kept 10 minutes. Matching is in memory and stops at the cap.
 * Nothing about the visitor or their CV is stored or logged here.
 */
export const JOB_TIMEOUT_MS = 2500;
export const MORE_TIMEOUT_MS = 2500;
const TTL = 10 * 60_000;
/** Same pool size as SOJI Pro's Tech list (lib/app/jobs-feed.ts TECH_POOL). */
export const TECH_POOL = 1500;

export class TimeoutError extends Error {}

export function withTimeout<T>(p: Promise<T>, ms: number): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  return Promise.race([p, new Promise<T>((_, reject) => { timer = setTimeout(() => reject(new TimeoutError("timeout")), ms); })]).finally(() => clearTimeout(timer));
}

/** Small time-boxed cache with a size cap (it can never grow without end). Failed builds are not kept. */
function boxCache<T>(max: number) {
  const m = new Map<string, { at: number; v: Promise<T> }>();
  return (key: string, build: () => Promise<T>): Promise<T> => {
    const hit = m.get(key);
    if (hit && Date.now() - hit.at < TTL) return hit.v;
    if (m.size >= max) m.clear();
    const v = build();
    m.set(key, { at: Date.now(), v });
    v.catch(() => m.delete(key));
    return v;
  };
}

const jobCache = boxCache<CardJob | null>(300);
const techPools = boxCache<PoolJob[]>(12);

export const poolKey = (section: JobSection, slug: string) => `${section}:${slug}`;

/** The open, public role behind a job page, shaped for the card; null when unknown, closed or still in Pro early access. */
export function loadCardJob(section: JobSection, slug: string): Promise<CardJob | null> {
  return jobCache(poolKey(section, slug), () => withTimeout(readJob(section, slug), JOB_TIMEOUT_MS));
}

async function readJob(section: JobSection, slug: string): Promise<CardJob | null> {
  if (section === "ai") {
    const job = await getJobBySlug(slug, "en");
    if (!job || job.earlyUntil || !isJobOpen(job)) return null;
    const en = job.translations.find((t) => t.locale === "en") ?? job.translation;
    return { title: job.enTitle || en?.title || slug, company: job.company, description: en?.description ?? "", location: job.location, remote: job.remote, categories: job.categories, languages: job.languages, officeCodes: [] };
  }
  if (section === "tech") {
    const row = await getTechJob(slug);
    if (!row || row.closedAt) return null;
    return { title: row.title, company: row.company, description: row.description, location: techLocation(countryList(row.countries)), remote: true, categories: classifyTitle(row.title).map((c) => c.slug), languages: detectLanguages(row.title), officeCodes: [] };
  }
  if (!worldEnabled()) return null;
  const row = await getWorldJob(slug).catch((e) => {
    markWorldDown(e);
    throw e;
  });
  if (!row || row.closedAt) return null;
  const codes = countryList(row.countries);
  const remote = row.workMode === "remote";
  const main = row.country ? canonicalCode(row.country) : "";
  const officeCodes = remote ? [] : [...new Set(codes.filter((c) => /^[A-Z]{2}$/.test(c)).concat(main && !codes.length ? [main] : []))];
  return {
    title: row.title,
    company: row.company,
    description: row.description,
    location: remote ? techLocation(codes) : row.location,
    remote,
    categories: classifyTitle(row.title).map((c) => c.slug),
    languages: detectLanguages(row.title),
    officeCodes,
  };
}

/** Public SOJI roles from the shared 5-minute slim list (no extra read when another page already warmed it). */
async function sojiPool(): Promise<PoolJob[]> {
  const jobs = await getSlimActiveJobs("en");
  return jobs.map((j) => ({ ...j, key: poolKey("ai", j.slug) }));
}

/** Open Tech & Startups roles in the person's regions (worldwide and "not stated" included), newest first, as Pro reads them. */
function techPool(country: string): Promise<PoolJob[]> {
  const regions = ["WW", ...regionsOf(country ? [country] : []).split(",").filter(Boolean)];
  const key = regions.join(",");
  return techPools(key, async () => {
    const rows = await prisma.techJob.findMany({
      where: { closedAt: null, OR: [...regions.map((r) => ({ regions: { contains: `,${r},` } })), { regions: "" }] },
      orderBy: [{ postedAt: "desc" }, { firstSeenAt: "desc" }],
      take: TECH_POOL,
      select: { slug: true, company: true, title: true, countries: true },
    });
    return rows.map((r) => ({
      key: poolKey("tech", r.slug),
      id: r.slug,
      company: r.company,
      location: techLocation(countryList(r.countries)),
      remote: true,
      contractType: "full_time",
      salaryMin: null,
      salaryMax: null,
      categories: classifyTitle(r.title).map((c) => c.slug),
      languages: [],
      translation: { title: r.title },
      enTitle: r.title,
    }));
  });
}

/** Everything SOJI Pro would list for this person's country, or null when it cannot be read in time. */
export async function proPool(country: string): Promise<PoolJob[] | null> {
  try {
    return await withTimeout(
      (async () => {
        const [soji, techOn] = await Promise.all([sojiPool(), getTechSettings().then((s) => s.publicOn)]);
        return techOn ? [...soji, ...(await techPool(country))] : soji;
      })(),
      MORE_TIMEOUT_MS,
    );
  } catch {
    return null;
  }
}

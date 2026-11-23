import { appDb, appJobReader } from "@/lib/app/db";
import { matchJobs, sojiMatches } from "@/lib/cv/match";
import { profileToPrefs } from "./match-adapter";
import { checkPreparation } from "./preparation";
import { eligibility, type Eligibility } from "./eligibility";

/**
 * Jobs that fit an account's profile (APP-080), used by /app/jobs, the home KPIs (APP-100) and the alerts (APP-081).
 * Same engine as the CV Review; eligibility explained per job. Returns null when the profile has no target role yet.
 */
export type FeedJob = {
  preparation?: ReturnType<typeof checkPreparation> & {area:string|null;country:string|null;languages:string[]};
  slug: string;
  title: string;
  company: string;
  score: number;
  createdAt: string;
  salary: { min: number | null; max: number | null; currency: string };
  elig: Eligibility;
  status: string | null;
  /** SOJI Pro early access: the job is not public yet; ISO date when it goes public. */
  earlyUntil?: string | null;
};

const arr = <T,>(v: unknown): T[] => (Array.isArray(v) ? (v as T[]) : []);
export const NEW_DAYS = 7;

/** `early`: include jobs still in SOJI Pro early access (paid plans only). */
export async function jobsForAccount(accountId: string, locale: string, limit = 60, opts: { early?: boolean; preparation?:boolean } = {}): Promise<FeedJob[] | null> {
  const [p, exps, skills, apps] = await Promise.all([
    appDb().proProfile.findUnique({ where: { accountId } }),
    appDb().proExperience.findMany({ where: { accountId }, select: { title: true, bullets: true } }),
    appDb().proSkill.findMany({ where: { accountId }, select: { name: true } }),
    appDb().proApplication.findMany({ where: { accountId, jobSlug: { not: null } }, select: { jobSlug: true, status: true } }),
  ]);
  if (!p) return null;
  const input = profileToPrefs(p);
  if (!input) return null;
  const text = [p.headline, p.summary, ...exps.map((e) => `${e.title} ${arr<string>(e.bullets).join(" ")}`), ...skills.map((s) => s.name)].filter(Boolean).join("\n");
  const excluded = arr<string>(p.excludedPlatforms).map((x) => x.toLowerCase());
  const matches = (await sojiMatches(input.prefs, input.targetField, locale, text, { early: opts.early, source: appJobReader() })).filter((m) => !excluded.some((x) => m.job.company.toLowerCase().includes(x)));
  const statusBySlug = new Map(apps.map((a) => [a.jobSlug!, a.status]));
  const prof = { country: p.country, workAuth: arr<{ country: string }>(p.workAuth), languages: arr<{ code: string }>(p.languages) };
  return matches.slice(0, limit).map((m) => ({
    ...(opts.preparation?{preparation:{...checkPreparation(m.job,p),area:m.job.categories[0]??null,country:p.country,languages:prof.languages.map(lang=>lang.code)}}:{}),
    slug: m.job.slug,
    title: m.job.translation?.title ?? m.job.slug,
    company: m.job.company,
    score: m.score,
    createdAt: m.job.createdAt.toISOString(),
    salary: { min: m.job.salaryMin, max: m.job.salaryMax, currency: m.job.salaryCurrency },
    elig: eligibility({ location: m.job.location, remote: m.job.remote, languages: m.job.languages }, prof),
    status: statusBySlug.get(m.job.slug) ?? null,
    earlyUntil: m.job.earlyUntil?.toISOString() ?? null,
  }));
}

export const isNewJob = (createdAt: string, now: Date) => now.getTime() - new Date(createdAt).getTime() <= NEW_DAYS * 86_400_000;

/** One row of "SOJI jobs" (spec 2026-11-12 §4): every open job; score and eligibility only for paid plans with a profile. */
export type SojiJob = Omit<FeedJob, "score" | "elig"> & { score: number | null; elig: Eligibility | null; matched: boolean };

/**
 * Every open SOJI job for the app's "SOJI jobs" page. Paid (`scored`): jobs that fit first (by score, eligible), then the other
 * eligible ones (newest first), then the ones the person cannot apply to, marked. Free: the full list, newest first, no score.
 */
export async function allJobsForAccount(accountId: string, locale: string, opts: { scored: boolean }): Promise<SojiJob[]> {
  const [{ getActiveJobs }, apps] = await Promise.all([import("@/lib/jobs"), appDb().proApplication.findMany({ where: { accountId, jobSlug: { not: null } }, select: { jobSlug: true, status: true } })]);
  // Paid plans see SOJI Pro early-access jobs; the free plan sees the same public list as the site.
  const jobs = await getActiveJobs(locale, { early: opts.scored, source: appJobReader() });
  const statusBySlug = new Map(apps.map((a) => [a.jobSlug!, a.status]));
  const base = (j: (typeof jobs)[number]) => ({
    slug: j.slug,
    title: j.translation?.title ?? j.slug,
    company: j.company,
    createdAt: j.createdAt.toISOString(),
    salary: { min: j.salaryMin, max: j.salaryMax, currency: j.salaryCurrency },
    status: statusBySlug.get(j.slug) ?? null,
    earlyUntil: j.earlyUntil?.toISOString() ?? null,
  });
  if (!opts.scored) return jobs.map((j) => ({ ...base(j), score: null, elig: null, matched: false }));

  const [p, exps, skills] = await Promise.all([
    appDb().proProfile.findUnique({ where: { accountId } }),
    appDb().proExperience.findMany({ where: { accountId }, select: { title: true, bullets: true } }),
    appDb().proSkill.findMany({ where: { accountId }, select: { name: true } }),
  ]);
  const input = p ? profileToPrefs(p) : null;
  const scoreBy = new Map<string, number>();
  if (p && input) {
    const text = [p.headline, p.summary, ...exps.map((e) => `${e.title} ${arr<string>(e.bullets).join(" ")}`), ...skills.map((s) => s.name)].filter(Boolean).join("\n");
    const excluded = arr<string>(p.excludedPlatforms).map((x) => x.toLowerCase());
    for (const m of matchJobs(jobs, input.prefs, input.targetField, text)) if (!excluded.some((x) => m.job.company.toLowerCase().includes(x))) scoreBy.set(m.job.slug, m.score);
  }
  const prof = p ? { country: p.country, workAuth: arr<{ country: string }>(p.workAuth), languages: arr<{ code: string }>(p.languages) } : null;
  const rows: SojiJob[] = jobs.map((j) => ({
    ...base(j),
    score: scoreBy.get(j.slug) ?? null,
    matched: scoreBy.has(j.slug),
    elig: prof ? eligibility({ location: j.location, remote: j.remote, languages: j.languages }, prof) : null,
  }));
  return sortSojiJobs(rows);
}

/** Tier order: matched & eligible (score desc) → other eligible (newest) → not eligible (newest). Stable. */
export function sortSojiJobs<T extends { score: number | null; matched: boolean; elig: { status: string } | null; createdAt: string }>(rows: T[]): T[] {
  const tier = (r: T) => (r.elig?.status === "no" ? 2 : r.matched ? 0 : 1);
  return rows
    .map((r, i) => ({ r, i }))
    .sort((a, b) => tier(a.r) - tier(b.r) || (tier(a.r) === 0 ? (b.r.score ?? 0) - (a.r.score ?? 0) : b.r.createdAt.localeCompare(a.r.createdAt)) || a.i - b.i)
    .map((x) => x.r);
}

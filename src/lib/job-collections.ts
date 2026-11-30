import { getActiveJobs } from "./jobs";
import { JOB_ROLES, ROLE_BY_SLUG, matchesRole } from "./job-roles";
import { formatSalary } from "./utils";
import { hubIndexable } from "./hub-intro";
import {
  JOB_CATEGORIES,
  companySlug,
  getCategory,
  type JobCategory,
} from "./job-taxonomy";

type ActiveJob = Awaited<ReturnType<typeof getActiveJobs>>[number];

export type CollectionStats = {
  count: number;
  companies: string[];
  payMin: number | null;
  payMax: number | null;
  currency: string;
  sampleTitles: string[];
  lastModified: Date | null;
};

function stats(jobs: ActiveJob[]): CollectionStats {
  const mins = jobs.map((j) => j.salaryMin).filter((n): n is number => !!n);
  const maxs = jobs.map((j) => j.salaryMax ?? j.salaryMin).filter((n): n is number => !!n);
  const times = jobs.map((j) => j.updatedAt.getTime());
  return {
    count: jobs.length,
    companies: [...new Set(jobs.map((j) => j.company))],
    payMin: mins.length ? Math.min(...mins) : null,
    payMax: maxs.length ? Math.max(...maxs) : null,
    currency: jobs.find((j) => j.salaryMin || j.salaryMax)?.salaryCurrency ?? "USD",
    sampleTitles: jobs.slice(0, 4).map((j) => j.translation?.title ?? ""),
    lastModified: times.length ? new Date(Math.max(...times)) : null,
  };
}

export const collectionStats = stats;

export type CategoryEntry = { category: JobCategory; count: number; indexable: boolean };
export type CompanyEntry = { slug: string; name: string; count: number; indexable: boolean };

/** Everything the site can link to / put in the sitemap, derived live from active jobs. */
export async function getCollections(locale: string) {
  const jobs = await getActiveJobs(locale);

  const categories: (CategoryEntry & { lastModified: Date | null })[] = JOB_CATEGORIES.map((category) => {
    const members = jobs.filter((j) => j.categories.includes(category.slug));
    return {
      category,
      count: members.length,
      indexable: hubIndexable(members.length),
      lastModified: stats(members).lastModified,
    };
  }).filter((c) => c.count > 0);

  const byCompany = new Map<string, ActiveJob[]>();
  for (const job of jobs) {
    const list = byCompany.get(job.company) ?? [];
    list.push(job);
    byCompany.set(job.company, list);
  }
  const companies: (CompanyEntry & { lastModified: Date | null })[] = [...byCompany.entries()]
    .map(([name, members]) => ({
      slug: companySlug(name),
      name,
      count: members.length,
      indexable: hubIndexable(members.length),
      lastModified: stats(members).lastModified,
    }))
    .sort((a, b) => b.count - a.count);

  return { jobs, categories, companies };
}

export async function getCategoryCollection(slug: string, locale: string) {
  const category = getCategory(slug);
  if (!category) return null;
  const all = await getActiveJobs(locale);
  const jobs = all.filter((j) => j.categories.includes(slug));
  if (jobs.length === 0) return null;
  return { category, jobs, stats: stats(jobs), indexable: hubIndexable(jobs.length) };
}

export async function getCompanyCollection(slug: string, locale: string) {
  const all = await getActiveJobs(locale);
  const jobs = all.filter((j) => companySlug(j.company) === slug);
  if (jobs.length === 0) return null;
  return {
    company: jobs[0].company,
    jobs,
    stats: stats(jobs),
    indexable: hubIndexable(jobs.length),
    categories: JOB_CATEGORIES.filter((c) => jobs.some((j) => j.categories.includes(c.slug))),
  };
}

export function toCardData(job: ActiveJob) {
  return {
    slug: job.slug,
    company: job.company,
    companyLogo: job.companyLogo,
    location: job.location,
    remote: job.remote,
    contractType: job.contractType,
    salaryMin: job.salaryMin,
    salaryMax: job.salaryMax,
    salaryCurrency: job.salaryCurrency,
    featured: job.featured,
    title: job.translation?.title ?? "",
    summary: job.translation?.summary ?? "",
    verifiedAt: job.verifiedAt,
  };
}

/** Formatted min/max hourly pay for intro copy, or null when no job lists pay. */
export function payParts(s: { payMin: number | null; payMax: number | null; currency: string }) {
  if (!s.payMin && !s.payMax) return null;
  const lo = s.payMin ?? s.payMax!;
  const hi = s.payMax ?? s.payMin!;
  const fmt = (n: number) => formatSalary(n, null, s.currency, false)!.replace(/^From /, "");
  return { min: fmt(lo), max: fmt(hi) };
}

/** English title of a job, used to classify roles independently of the page language. */
export const englishTitle = (j: Pick<ActiveJob, "translations" | "translation">) => j.translations.find((t) => t.locale === "en")?.title ?? j.translation?.title ?? "";

export async function getRoleCollection(slug: string, locale: string) {
  const role = ROLE_BY_SLUG.get(slug);
  if (!role) return null;
  const all = await getActiveJobs(locale);
  const jobs = all.filter((j) => matchesRole(role, englishTitle(j)));
  if (jobs.length === 0) return null;
  return { role, jobs, stats: stats(jobs), indexable: hubIndexable(jobs.length) };
}

/** Every role with at least one open job, for navigation and the sitemap. */
export async function getRoleEntries(locale: string) {
  const all = await getActiveJobs(locale);
  return JOB_ROLES.map((role) => {
    const members = all.filter((j) => matchesRole(role, englishTitle(j)));
    return {
      role,
      count: members.length,
      indexable: hubIndexable(members.length),
      lastModified: stats(members).lastModified,
    };
  }).filter((r) => r.count > 0);
}

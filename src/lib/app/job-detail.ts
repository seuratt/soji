import { getJobBySlug } from "@/lib/jobs";
import { entrySlug } from "./preparation";

/** What the App's job panel shows (audit 2026-11-25, step 2). Plain data, no AI; the eligibility comes from the list row. */
export type JobDetail = {
  slug: string;
  title: string;
  company: string;
  location: string;
  remote: boolean;
  salary: { min: number | null; max: number | null; currency: string };
  /** Markdown from the listing, in the person's language when we have it. */
  description: string;
  verifiedAt: string | null;
  /** Counts the click and sends the person to the listing (same route as the public job page). */
  applyHref: string;
};

/**
 * One open role for the panel. Closed roles and unknown slugs return null. Roles still in SOJI Pro early access are only
 * returned when `early` (paid plans), exactly as in the list.
 */
export async function loadJobDetail(slug: string, locale: string, opts: { early: boolean }): Promise<JobDetail | null> {
  const clean = entrySlug(slug);
  if (!clean) return null;
  const job = await getJobBySlug(clean, locale);
  if (!job || !job.active || (job.earlyUntil && !opts.early)) return null;
  const prefix = locale === "en" ? "" : `/${locale}`;
  return {
    slug: job.slug,
    title: job.translation?.title ?? job.slug,
    company: job.company,
    location: job.location,
    remote: job.remote,
    salary: { min: job.salaryMin, max: job.salaryMax, currency: job.salaryCurrency },
    description: job.translation?.description ?? "",
    verifiedAt: job.verifiedAt?.toISOString() ?? null,
    applyHref: `${prefix}/jobs/${job.slug}/apply`,
  };
}

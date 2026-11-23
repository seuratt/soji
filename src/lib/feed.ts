import { getActiveJobs } from "./jobs";
import { memoizeAsync } from "./memo";
import { describeLocation } from "./location";
import { getCategory } from "./job-taxonomy";
import { companySlug } from "./job-taxonomy";
import { localizedUrl } from "./seo";
import { ALL_LOCALES } from "@/i18n/config";

export function feedLocale(value: string | null) {
  return (ALL_LOCALES as readonly string[]).includes(value ?? "") ? (value as string) : "en";
}

type Job = Awaited<ReturnType<typeof getActiveJobs>>[number];

/** One open role as plain, citable data. `url` is the SOJI page; applications go through it. */
export function toFeedItem(job: Job, locale: string) {
  const place = describeLocation(job.location, job.remote, locale);
  const hasPay = !!(job.salaryMin || job.salaryMax);
  return {
    id: job.slug,
    url: localizedUrl(locale, `jobs/${job.slug}`),
    markdownUrl: `${localizedUrl("en", "").replace(/\/$/, "")}/feed/jobs/${job.slug}.md${locale === "en" ? "" : `?lang=${locale}`}`,
    title: job.translation?.title ?? "",
    summary: job.translation?.summary ?? "",
    platform: job.company,
    platformUrl: localizedUrl(locale, `jobs/company/${companySlug(job.company)}`),
    remote: job.remote,
    location: place.label,
    worldwide: place.worldwide,
    eligibleCountries: place.countries,
    contractType: job.contractType.toLowerCase(),
    pay: hasPay
      ? { min: job.salaryMin ?? job.salaryMax, max: job.salaryMax ?? job.salaryMin, currency: job.salaryCurrency, period: "hour" }
      : null,
    fields: job.categories.map((c) => getCategory(c)?.name.en ?? c),
    languagesRequired: job.languages ?? [],
    postedAt: job.createdAt.toISOString(),
    lastVerifiedAt: job.verifiedAt ? job.verifiedAt.toISOString() : null,
    validThrough: job.expiresAt ? job.expiresAt.toISOString() : null,
  };
}

export type FeedItem = ReturnType<typeof toFeedItem>;

export function payText(item: FeedItem) {
  if (!item.pay) return "pay not listed";
  const { min, max, currency } = item.pay;
  const cur = currency === "USD" ? "$" : `${currency} `;
  return min === max ? `${cur}${min}/hour` : `${cur}${min}–${cur}${max}/hour`;
}

const feedJobs = new Map<string, () => Promise<Job[]>>();

/**
 * Open roles for the public feeds, kept for a minute per language. Crawlers and AI assistants call these files all day; without this each call
 * read every role with all its translations from the database. Callers get their own copy of the list, so they can sort or filter it.
 */
export async function getFeedJobs(locale: string): Promise<Job[]> {
  let get = feedJobs.get(locale);
  if (!get) {
    get = memoizeAsync(() => getActiveJobs(locale), 60_000);
    feedJobs.set(locale, get);
  }
  return [...(await get())];
}

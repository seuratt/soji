import { getTranslations } from "next-intl/server";
import { getActiveJobs } from "@/lib/jobs";
import { getPublishedArticles } from "@/lib/articles";
import { computePayIndex, platformOf } from "@/lib/pay-index";
import { platformFacts } from "@/lib/platform-facts";
import { PLATFORMS, REVIEW_SLUG, platformForSlug } from "@/lib/platforms";
import { companySlug, getCategory, pick } from "@/lib/job-taxonomy";
import { formatDate, formatSalary } from "@/lib/utils";
import { aiScope, codesScope, scopeNames } from "./apply-scope";
import { payComparison, payContextText, type PayRole } from "./pay-compare";
import { jobFaq, type JobFaqT } from "./job-faq";
import { interviewSentence, processFor, processRows, type ProcessT } from "@/lib/platform-process";

/**
 * Data for the job page extras (SEO-10..13), so the three job pages only render. Everything here comes from the job, the
 * Pay Index, platform-facts or the site's own articles; a block without data gets null and does not render.
 */

export function listFormat(locale: string, type: "conjunction" | "disjunction" = "conjunction") {
  return (items: string[]) => {
    try {
      return new Intl.ListFormat(locale, { style: "long", type }).format(items);
    } catch {
      return items.join(", ");
    }
  };
}

type AiJob = PayRole & { slug: string; title: string; location: string; remote: boolean; verifiedAt: Date | null; createdAt: Date };

/** AI (referral) job page. */
export async function aiJobExtras(job: AiJob, locale: string) {
  const [jobs, articles, t, tf, tp] = await Promise.all([
    getActiveJobs(locale),
    getPublishedArticles(locale),
    getTranslations({ locale, namespace: "jobExtras" }),
    getTranslations({ locale, namespace: "jobFacts" }),
    getTranslations({ locale, namespace: "platformProcess" }),
  ]);
  const index = computePayIndex(jobs, locale);
  const comparison = payComparison(job, index);
  const pay = formatSalary(job.salaryMin, job.salaryMax, job.salaryCurrency);
  const label = comparison ? (comparison.basis === "field" ? pick(getCategory(comparison.slug)!.name, locale) : comparison.name) : "";
  const context = comparison ? payContextText(comparison, t as unknown as JobFaqT, label, formatDate(index.lastUpdated ?? new Date(), locale)) : null;

  const scope = aiScope(job);
  const places = scope.kind === "list" ? scopeNames(scope.codes, locale) : [];

  const company = platformOf(job.company);
  const platform = PLATFORMS.find((p) => p.company === company) ?? null;
  const facts = platformFacts(jobs, company, locale);
  const reviews = platform ? articles.filter((a) => REVIEW_SLUG.test(a.slug) && platformForSlug(a.slug)?.id === platform.id) : [];
  // The review written in the page's language first (PT/ES have their own "is X legit" articles), else any review.
  const review = reviews.find((a) => a.translations.some((tr) => tr.locale === locale)) ?? reviews[0] ?? null;
  const meta = job.meta && typeof job.meta === "object" ? (job.meta as { payCadence?: unknown }) : {};
  const cadence = ["weekly", "biweekly", "monthly", "per_task"].includes(String(meta.payCadence)) ? tf(`cadence.${String(meta.payCadence)}`) : null;

  // How the platform pays and screens people, from its own help pages (lib/platform-process.ts, Q-D2-2).
  const process = processFor(platform?.id);
  const platformName = platform?.name ?? job.company;
  const processRowsShown = processRows(process, tp as unknown as ProcessT, (iso) => formatDate(new Date(`${iso}T12:00:00Z`), locale), listFormat(locale, "disjunction"));

  const checked = formatDate(job.verifiedAt ?? job.createdAt, locale);
  const applyNote = interviewSentence(process, platformName, tp as unknown as ProcessT);
  const faq = jobFaq({ title: job.title, company: job.company, pay, payContext: context, scope, places, checked, apply: { kind: "ai", note: applyNote } }, t as unknown as JobFaqT, listFormat(locale));

  return {
    pay: { comparison, pay, context },
    apply: { scope, places },
    trust: {
      kind: "ai" as const,
      platform: platformName,
      process: processRowsShown,
      facts: { roles: facts.roles, worldwide: facts.worldwide, lastChecked: facts.lastChecked ? formatDate(facts.lastChecked, locale) : null },
      cadence,
      review: review ? { slug: review.slug } : null,
      hub: facts.roles > 0 ? `/jobs/company/${companySlug(job.company)}` : null,
    },
    faq,
  };
}

type CareersJob = { title: string; company: string; countries: unknown; salary: string | null; ats: string; lastSeenAt: Date; workMode?: string; visa?: string | null };

/**
 * Tech & Startups and Worldwide role pages. No pay comparison yet: these roles carry no parsed salary (0 rows with a salary on
 * 2026-11-29); the salary extraction of SEO-23 can feed PayVsMarket later.
 */
export async function careersJobExtras(job: CareersJob, locale: string) {
  const t = await getTranslations({ locale, namespace: "jobExtras" });
  // A hybrid or on-site role names where the office is, not who may apply: no country question (Q-D2-4). The visa question
  // comes only from a clear positive signal in the posting (SEO-21).
  const scope = !job.workMode || job.workMode === "remote" ? codesScope(job.countries) : ({ kind: "unknown" } as const);
  const places = scope.kind === "list" ? scopeNames(scope.codes, locale) : [];
  const checked = formatDate(job.lastSeenAt, locale);
  return {
    trust: { kind: "careers" as const, company: job.company, ats: job.ats, checked },
    faq: [
      ...jobFaq({ title: job.title, company: job.company, pay: job.salary?.trim() || null, scope, places, checked, apply: { kind: "careers", ats: job.ats } }, t as unknown as JobFaqT, listFormat(locale)),
      ...(job.visa === "yes" ? [{ q: t("faqVisaQ"), a: t("faqVisaA", { company: job.company }) }] : []),
    ],
  };
}

import { getTranslations } from "next-intl/server";
import { getSlimActiveJobs } from "@/lib/jobs";
import { prisma } from "@/lib/prisma";
import { memoizeAsync } from "@/lib/memo";
import { mergedInto } from "@/lib/article-merges";
import { computePayIndex, platformOf } from "@/lib/pay-index";
import { platformFacts } from "@/lib/platform-facts";
import { PLATFORMS, REVIEW_SLUG, platformForSlug } from "@/lib/platforms";
import { companySlug, getCategory, pick } from "@/lib/job-taxonomy";
import { formatDate, formatSalary } from "@/lib/utils";
import { aiScope, codesScope, scopeNames } from "./apply-scope";
import { payComparison, payContextText, type PayRole } from "./pay-compare";
import { jobFaq, type JobFaqT } from "./job-faq";
import { pickMarket, worldPayMarkets, type MarketRow } from "@/lib/world/pay-market";
import { formatWorldSalary } from "@/lib/world/filter-copy";
import { inCountry } from "@/lib/world/visa-copy";
import { worldCopy } from "@/lib/world/copy";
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

/**
 * Published articles as slug + languages only, kept 10 minutes: the trust block needs the platform review's slug and whether it
 * exists in the page language, not every article's content (QA D2 R-2).
 */
const reviewArticles = memoizeAsync(async () => {
  const rows = await prisma.article.findMany({ where: { published: true }, select: { slug: true, translations: { select: { locale: true } } }, orderBy: { publishedAt: "desc" } });
  return rows.filter((a) => !mergedInto(a.slug));
}, 10 * 60_000);

type AiJob = PayRole & { slug: string; title: string; location: string; remote: boolean; verifiedAt: Date | null; createdAt: Date };

/** AI (referral) job page. */
export async function aiJobExtras(job: AiJob, locale: string) {
  const [jobs, articles, t, tf, tp] = await Promise.all([
    getSlimActiveJobs(locale),
    reviewArticles(),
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
      // The platform's data page (SEO-19): a listed platform with open roles always has one (QA final F-2).
      dataPage: platform ? `/platforms/${platform.id}` : null,
    },
    faq,
  };
}

type CareersJob = {
  title: string; company: string; countries: unknown; salary: string | null; ats: string; lastSeenAt: Date; workMode?: string; visa?: string | null;
  /** Worldwide roles: the pay read from the posting (SEO-23) and where the role is, for "pay against the market". */
  world?: MarketRow;
};

/**
 * Tech & Startups and Worldwide role pages. Worldwide roles with pay read from the posting get "pay against the market" when
 * a comparable market exists (same area, period and currency, in the country or else the region, n >= MIN_N; QA D2 F-3).
 * Tech & Startups roles carry no pay yet, so they never show it.
 */
export async function careersJobExtras(job: CareersJob, locale: string) {
  const t = await getTranslations({ locale, namespace: "jobExtras" });
  const pay = job.world ? await worldPay(job.world, locale, t as unknown as JobFaqT).catch(() => null) : null;
  // A hybrid or on-site role names where the office is, not who may apply: no country question (Q-D2-4). The visa question
  // comes only from a clear positive signal in the posting (SEO-21).
  const scope = !job.workMode || job.workMode === "remote" ? codesScope(job.countries) : ({ kind: "unknown" } as const);
  const places = scope.kind === "list" ? scopeNames(scope.codes, locale) : [];
  const checked = formatDate(job.lastSeenAt, locale);
  return {
    trust: { kind: "careers" as const, company: job.company, ats: job.ats, checked },
    pay,
    faq: [
      ...jobFaq({ title: job.title, company: job.company, pay: job.salary?.trim() || null, payContext: pay?.context ?? null, scope, places, checked, apply: { kind: "careers", ats: job.ats } }, t as unknown as JobFaqT, listFormat(locale)),
      ...(job.visa === "yes" ? [{ q: t("faqVisaQ"), a: t("faqVisaA", { company: job.company }) }] : []),
    ],
  };
}

/**
 * The pay block of a Worldwide role: its range and the comparable market median, both in the role's currency and period
 * ("This role pays $120,000–$150,000 / year. The median for Engineering roles in Germany on SOJI is €85,000 / year…").
 */
async function worldPay(role: MarketRow, locale: string, t: JobFaqT) {
  const { markets, asOf } = await worldPayMarkets();
  const m = pickMarket(markets, role);
  if (!m || role.salaryMin === null) return null;
  const fmt = (n: number) => formatWorldSalary(n, n, role.salaryCurrency, role.salaryPeriod, locale)!;
  const c = worldCopy(locale);
  // A median of ranges is a midpoint ($103,963.75): yearly and monthly pay read as whole units, hourly pay keeps cents.
  const median = role.salaryPeriod === "hour" ? Math.round(m.stat.median * 100) / 100 : Math.round(m.stat.median);
  const values = { area: c.areas[role.area] ?? role.area, median: fmt(median), n: m.stat.n, date: formatDate(asOf, locale) };
  const context = m.place.kind === "country"
    ? t("payWorldCountry", { ...values, where: inCountry(m.place.code, locale) })
    : t("payWorldRegion", { ...values, region: c.regions[m.place.code] ?? m.place.code });
  return {
    comparison: { low: role.salaryMin, high: role.salaryMax ?? role.salaryMin, stat: m.stat },
    pay: formatWorldSalary(role.salaryMin, role.salaryMax, role.salaryCurrency, role.salaryPeriod, locale),
    context,
    /** The bar's end label in the role's own currency and period, instead of the AI roles' hourly dollars. */
    scale: { currency: role.salaryCurrency!, period: role.salaryPeriod! },
  };
}

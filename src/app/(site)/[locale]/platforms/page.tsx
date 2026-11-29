import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { AlertCapture } from "@/components/alert-capture";
import { CompanyLogo } from "@/components/company-logo";
import { Container } from "@/components/container";
import { Link } from "@/i18n/navigation";
import { getPublishedArticles } from "@/lib/articles";
import { companySlug } from "@/lib/job-taxonomy";
import { getActiveJobs } from "@/lib/jobs";
import { getPayIndex, platformOf, usd } from "@/lib/pay-index";
import { PLATFORMS, REVIEW_SLUG, platformForSlug } from "@/lib/platforms";
import { breadcrumbJsonLd, jsonLdString, localizedUrl, pageAlternates } from "@/lib/seo";
import { platformFacts } from "@/lib/platform-facts";
import { formatDate } from "@/lib/utils";
import { platformPageState } from "@/lib/platform-page";
import { processFor, type ProcessT } from "@/lib/platform-process";
import { processLabels } from "@/lib/platform-page";
import { listFormat } from "@/lib/job-extras/extras";

export const revalidate = 300;

type Params = Promise<{ locale: string }>;

export function generateStaticParams() {
  return [];
}

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "platforms" });
  return {
    title: t("metaTitle"),
    description: t("metaDescription"),
    alternates: pageAlternates(locale, "platforms"),
  };
}

export default async function PlatformsPage({ params }: { params: Params }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("platforms");
  const tp = (await getTranslations("platformProcess")) as unknown as ProcessT;
  const tool = await getTranslations("compareTool");

  const [articles, jobs, payIndex] = await Promise.all([getPublishedArticles(locale), getActiveJobs(locale), getPayIndex(locale)]);

  // One row per platform with a review, open roles or a data page; numbers come from the site's own data, process facts from the platforms' own pages.
  const rows = PLATFORMS.map((p) => {
    const reviews = articles.filter((a) => REVIEW_SLUG.test(a.slug) && platformForSlug(a.slug)?.id === p.id);
    const review = reviews.find((a) => /pay/.test(a.slug)) ?? reviews[0];
    const roles = p.company ? jobs.filter((j) => platformOf(j.company) === p.company).length : 0;
    const stat = p.company ? payIndex.platforms.find((x) => x.name === p.company)?.stat : undefined;
    const facts = p.company ? platformFacts(jobs, p.company, locale) : null;
    const process = processFor(p.id);
    // The data page exists for platforms with roles, sourced facts or a review (SEO-19).
    const page = platformPageState(roles, process, !!review) !== "none";
    return { p, review, roles, stat, facts, page, labels: processLabels(process, tp, listFormat(locale, "disjunction")) };
  })
    .filter((r) => r.review || r.roles > 0 || r.page)
    .sort((a, b) => b.roles - a.roles || a.p.name.localeCompare(b.p.name));

  const itemList = {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    name: t("h1"),
    url: localizedUrl(locale, "platforms"),
    mainEntity: {
      "@type": "ItemList",
      numberOfItems: rows.length,
      itemListElement: rows.map((r, i) => ({
        "@type": "ListItem",
        position: i + 1,
        name: r.p.name,
        url: r.review ? localizedUrl(locale, `blog/${r.review.slug}`) : localizedUrl(locale, `jobs/company/${companySlug(r.p.name)}`),
      })),
    },
  };
  const breadcrumbs = breadcrumbJsonLd([
    { name: "SOJI", url: localizedUrl(locale) },
    { name: t("h1"), url: localizedUrl(locale, "platforms") },
  ]);

  return (
    <Container className="py-14 sm:py-20">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdString([itemList, breadcrumbs]) }} />
      <div className="max-w-2xl">
        <h1 className="font-display text-3xl font-semibold text-text sm:text-4xl">{t("h1")}</h1>
        <p className="mt-3 text-text-muted">{t("subtitle")}</p>
      </div>

      <section className="mt-10" aria-labelledby="platforms-table">
        <h2 id="platforms-table" className="font-display text-xl font-semibold text-text">{t("tableTitle")}</h2>
        <div className="mt-4 overflow-x-auto rounded-2xl border border-line">
          <table className="w-full min-w-[640px] text-left text-sm">
            <thead className="bg-paper-soft text-xs uppercase tracking-wide text-text-muted">
              <tr>
                {[t("colPlatform"), t("colRoles"), t("colMedian"), t("colPays"), t("colCadence"), t("colScreening")].map((h) => (
                  <th key={h} className="px-3 py-3 font-semibold">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map(({ p, roles, stat, page, labels }) => (
                <tr key={p.id} className="border-t border-line">
                  <td className="px-3 py-3 font-medium text-text">
                    {page ? <Link href={`/platforms/${p.id}`} className="text-accent-strong hover:underline">{p.name}</Link> : p.name}
                  </td>
                  <td className="px-3 py-3 tabular-nums text-text">{roles}</td>
                  <td className="px-3 py-3 tabular-nums text-text">{stat ? `${usd(stat.median)}/h` : "n/d"}</td>
                  <td className="px-3 py-3 text-text-muted">{labels.methods ?? t("notFound")}</td>
                  <td className="px-3 py-3 text-text-muted">{labels.cadence ?? t("notFound")}</td>
                  <td className="px-3 py-3 text-text-muted">{labels.interview ?? t("notFound")}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="mt-3 max-w-3xl text-xs text-text-muted">{t("tableNote")}</p>
        <p className="mt-3 text-sm">
          <Link href="/tools/compare-platforms" className="font-semibold text-accent-strong hover:underline">{tool("toolLink")} →</Link>
        </p>
      </section>

      <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {rows.map(({ p, review, roles, stat, facts, page }) => (
          <div key={p.id} className="flex flex-col rounded-2xl border border-surface-border bg-surface p-6">
            <div className="flex items-center gap-3">
              <CompanyLogo company={p.name} />
              <h2 className="text-lg font-semibold text-text">{p.name}</h2>
            </div>
            <dl className="mt-5 grid grid-cols-2 gap-4">
              <div>
                <dt className="text-xs text-text-muted">{t("median")}</dt>
                <dd className="mt-1 text-lg font-semibold text-text">{stat ? `${usd(stat.median)}/h` : "n/d"}</dd>
                <dd className="mt-0.5 text-xs text-text-muted">{stat ? t("sample", { n: stat.n }) : t("noData")}</dd>
              </div>
              <div>
                <dt className="text-xs text-text-muted">{t("roles")}</dt>
                <dd className="mt-1 text-lg font-semibold text-text">{roles}</dd>
              </div>
              {facts && roles > 0 && (
                <>
                  <div>
                    <dt className="text-xs text-text-muted">{t("worldwide")}</dt>
                    <dd className="mt-1 text-lg font-semibold text-text">{facts.worldwide}</dd>
                  </div>
                  {facts.lastChecked && (
                    <div>
                      <dt className="text-xs text-text-muted">{t("lastChecked")}</dt>
                      <dd className="mt-1 text-sm font-semibold text-text">{formatDate(facts.lastChecked, locale)}</dd>
                    </div>
                  )}
                  {facts.countries.length > 0 && (
                    <div className="col-span-2">
                      <dt className="text-xs text-text-muted">{t("countries")}</dt>
                      <dd className="mt-1 text-sm text-text">{facts.countries.map((c) => `${c.name} (${c.n})`).join(" · ")}</dd>
                    </div>
                  )}
                </>
              )}
            </dl>
            <div className="mt-5 flex flex-1 flex-wrap items-end gap-x-5 gap-y-2">
              {page && (
                <Link href={`/platforms/${p.id}`} className="text-sm font-semibold text-accent-strong hover:underline">
                  {t("dataPage")} →
                </Link>
              )}
              {review && (
                <Link href={`/blog/${review.slug}`} className="text-sm font-semibold text-accent-strong hover:underline">
                  {t("readReview")} →
                </Link>
              )}
              {roles > 0 && p.company && (
                <Link href={`/jobs/company/${companySlug(p.company)}`} className="text-sm font-semibold text-text hover:text-accent-strong">
                  {t("seeRoles")} →
                </Link>
              )}
            </div>
          </div>
        ))}
      </div>

      <p className="mt-6 max-w-2xl text-xs text-text-muted">{t("note")}</p>

      <div className="mt-12 max-w-3xl">
        <AlertCapture context="platform" source="platforms" locale={locale} />
      </div>
    </Container>
  );
}

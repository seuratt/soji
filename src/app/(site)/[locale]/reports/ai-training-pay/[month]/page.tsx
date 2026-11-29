import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Container } from "@/components/container";
import { Link } from "@/i18n/navigation";
import { PayStatTable } from "@/components/pay-stat-table";
import { getPayReport, monthBounds } from "@/lib/pay-report";
import { monthLabel } from "@/lib/report-format";
import { JOB_CATEGORIES, pick } from "@/lib/job-taxonomy";
import { MIN_N, usd } from "@/lib/pay-index";
import { countryLabel } from "@/lib/country-phrases";
import { SITE_URL } from "@/lib/site";
import { breadcrumbJsonLd, indexAlternates, jsonLdString, localizedUrl } from "@/lib/seo";
import { formatDate } from "@/lib/utils";
import { clipWords } from "@/lib/job-meta";

// A final edition never changes; a preview can be replaced by the final one, which revalidates /reports.
export const revalidate = 3600;

// Empty list + revalidate turns on ISR for this dynamic segment (like the job hubs): pages are rendered on first request and
// then served from cache, instead of on every request (QA D5a F5-3).
export function generateStaticParams() {
  return [];
}

type Props = { params: Promise<{ locale: string; month: string }> };

const fieldName = (slug: string, locale: string) => {
  const c = JOB_CATEGORIES.find((x) => x.slug === slug);
  return c ? pick(c.name, locale) : slug;
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale, month } = await params;
  const r = await getPayReport(month);
  if (!r) return {};
  const t = await getTranslations({ locale, namespace: "payReport" });
  const label = monthLabel(month, locale);
  return {
    title: t("title", { month: label }),
    description: clipWords(t(r.overall ? "summary" : "summaryNoPay", summaryValues(r, label))),
    alternates: indexAlternates(locale, `reports/ai-training-pay/${month}`, !r.preview),
    // A preview is not the edition of record: never indexed.
    robots: r.preview ? { index: false, follow: true } : undefined,
  };
}

function summaryValues(r: NonNullable<Awaited<ReturnType<typeof getPayReport>>>, label: string) {
  return {
    month: label, open: r.openRoles, newRoles: r.newRoles, closed: r.closedRoles, min: MIN_N,
    priced: r.overall?.n ?? 0, median: usd(r.overall?.median ?? 0), low: usd(r.overall?.p25 ?? 0), high: usd(r.overall?.p75 ?? 0),
  };
}

export default async function PayReportPage({ params }: Props) {
  const { locale, month } = await params;
  setRequestLocale(locale);
  const r = await getPayReport(month);
  if (!r) notFound();
  const t = await getTranslations("payReport");
  const label = monthLabel(month, locale);
  const asOf = formatDate(new Date(r.asOf), locale);
  const title = t("title", { month: label });
  const summary = t(r.overall ? "summary" : "summaryNoPay", summaryValues(r, label));
  const url = localizedUrl(locale, `reports/ai-training-pay/${month}`);
  const csv = `${SITE_URL}/feed/pay-report/${month}.csv`;
  const { start, end } = monthBounds(month);
  const cols = { roles: t("colRoles"), typical: t("colTypical"), median: t("colMedian") };
  const cite = `${t("cite", { month: label })} ${url}`;

  const jsonLd = [
    breadcrumbJsonLd([
      { name: "SOJI", url: localizedUrl(locale) },
      { name: t("indexTitle"), url: localizedUrl(locale, "reports") },
      { name: title, url },
    ]),
    ...(r.preview
      ? []
      : [{
          "@context": "https://schema.org",
          "@type": "Dataset",
          name: t("datasetName", { month: label }),
          description: summary,
          url,
          inLanguage: locale,
          isAccessibleForFree: true,
          license: "https://creativecommons.org/licenses/by/4.0/",
          temporalCoverage: `${start.toISOString().slice(0, 10)}/${new Date(end.getTime() - 86_400_000).toISOString().slice(0, 10)}`,
          dateCreated: r.asOf,
          creator: { "@type": "Organization", name: "SOJI", url: SITE_URL },
          measurementTechnique: t("m2", { min: MIN_N }),
          distribution: [{ "@type": "DataDownload", encodingFormat: "text/csv", contentUrl: csv }],
          ...(r.overall && { variableMeasured: [{ "@type": "PropertyValue", name: t("colMedian"), value: Math.round(r.overall.median), unitText: "USD/hour" }] }),
        }]),
  ];

  return (
    <Container className="py-14 sm:py-20">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdString(jsonLd) }} />
      <div className="mx-auto max-w-4xl">
        <p className="text-sm font-semibold uppercase tracking-wide text-accent-strong">{t("eyebrow")}</p>
        <h1 className="font-display mt-2 text-3xl font-semibold text-text sm:text-4xl">{title}</h1>
        {r.preview && (
          <p role="note" className="mt-4 rounded-2xl border border-accent/40 bg-accent-soft/40 p-4 text-sm font-medium text-text">{t("previewBanner", { date: asOf, month: label })}</p>
        )}
        <p className="mt-4 max-w-3xl text-lg leading-relaxed text-text-muted">{summary}</p>
        {r.vsPrevious && r.overall && r.vsPrevious.median !== null && (
          <p className="mt-3 max-w-3xl text-text-muted">
            {t("vsPrevious", { prev: monthLabel(r.vsPrevious.month, locale), prevMedian: usd(r.vsPrevious.median), median: usd(r.overall.median), prevOpen: r.vsPrevious.openRoles, open: r.openRoles })}
          </p>
        )}
        <p className="mt-6 flex flex-wrap gap-x-6 gap-y-2 text-sm">
          <a href={`/feed/pay-report/${month}.csv`} className="font-semibold text-accent-strong hover:underline">{t("csv")} →</a>
          <Link href="/pay-index" className="font-semibold text-accent-strong hover:underline">{t("payIndexLink")} →</Link>
        </p>

        {r.topFields.length > 0 && (
          <section className="mt-12">
            <h2 className="font-display text-2xl font-semibold text-text">{t("topTitle")}</h2>
            <ol className="mt-4 list-decimal space-y-1 pl-5 text-text-muted">
              {r.topFields.map((f) => (
                <li key={f.slug}>
                  <Link href={`/jobs/category/${f.slug}`} className="text-text hover:text-accent-strong hover:underline">{fieldName(f.slug, locale)}</Link>: {f.open}
                </li>
              ))}
            </ol>
          </section>
        )}

        {([
          ["byFieldTitle", t("colField"), r.fields.map((f) => ({ key: f.slug, label: fieldName(f.slug, locale), stat: f.stat }))],
          ["byPlatformTitle", t("colPlatform"), r.platforms.map((p) => ({ key: p.name, label: p.name, stat: p.stat }))],
        ] as const).map(([titleKey, first, rows]) => (
          <section key={titleKey} className="mt-12">
            <h2 className="font-display text-2xl font-semibold text-text">{t(titleKey)}</h2>
            {rows.length ? (
              <>
                <p className="mt-2 text-sm text-text-muted">{t("groupsIntro", { min: MIN_N })}</p>
                <PayStatTable cols={{ label: first, ...cols }} rows={[...rows]} />
              </>
            ) : (
              <p className="mt-2 text-sm text-text-muted">{t("none", { min: MIN_N })}</p>
            )}
          </section>
        ))}

        <section className="mt-12">
          <h2 className="font-display text-2xl font-semibold text-text">{t("byCountryTitle")}</h2>
          <div className="mt-5 overflow-x-auto rounded-2xl border border-line">
            <table className="w-full text-left text-sm">
              <thead className="bg-paper-soft text-xs uppercase tracking-wide text-text-muted">
                <tr>
                  <th className="px-3 py-3 font-semibold sm:px-4">{t("colCountry")}</th>
                  <th className="px-3 py-3 text-right font-semibold sm:px-4">{t("colOpen")}</th>
                  <th className="px-3 py-3 text-right font-semibold sm:px-4">{t("colMedian")}</th>
                </tr>
              </thead>
              <tbody>
                {r.countries.map((c) => (
                  <tr key={c.slug} className="border-t border-line">
                    <td className="px-3 py-3 font-medium text-text sm:px-4">
                      <Link href={`/pay/${c.slug}`} className="hover:text-accent-strong hover:underline">{countryLabel(c.iso, locale)}</Link>
                    </td>
                    <td className="px-3 py-3 text-right tabular-nums text-text-muted sm:px-4">{c.open}</td>
                    <td className="px-3 py-3 text-right tabular-nums text-text sm:px-4">{c.stat ? usd(c.stat.median) : <span className="text-xs text-text-muted">{t("countryFew", { min: MIN_N })}</span>}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <section className="mt-12 rounded-2xl border border-surface-border bg-surface p-6">
          <h2 className="font-display text-xl font-semibold text-text">{t("citeTitle")}</h2>
          <pre className="mt-3 overflow-x-auto whitespace-pre-wrap rounded-xl border border-line bg-white/[0.03] p-3 text-xs text-text select-all">{cite}</pre>
        </section>

        <section className="mt-12 rounded-2xl border border-line bg-paper-soft p-6">
          <h2 className="font-display text-xl font-semibold text-text">{t("methodTitle")}</h2>
          <ul className="mt-4 list-disc space-y-2 pl-5 text-sm leading-relaxed text-text-muted">
            <li>{t("m1", { date: asOf })}</li>
            <li>{t("m2", { min: MIN_N })}</li>
            <li>{t("m3")}</li>
            <li>{t("m4")}</li>
          </ul>
        </section>
      </div>
    </Container>
  );
}

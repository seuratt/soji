import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Container } from "@/components/container";
import { Link } from "@/i18n/navigation";
import { UpdatedLine } from "@/components/updated-line";
import { PayStatTable } from "@/components/pay-stat-table";
import { getCountryPay, getPayCountry, MIN_N, PAY_COUNTRIES, usd } from "@/lib/pay-index";
import { getCountryFacet } from "@/lib/job-facets";
import { pick } from "@/lib/job-taxonomy";
import { countryLabel, inCountry } from "@/lib/country-phrases";
import { SITE_URL } from "@/lib/site";
import { breadcrumbJsonLd, indexAlternates, jsonLdString, localizedUrl } from "@/lib/seo";
import { formatDate } from "@/lib/utils";
import { canApplyPath } from "@/lib/can-i-apply";
import { canApplyCopy, fromCountry } from "@/lib/can-i-apply-copy";

// Same cache as the Pay Index: the numbers move only when roles are published or closed.
export const revalidate = 300;

// Empty list + revalidate turns on ISR for this dynamic segment (like the job hubs): pages are rendered on first request and
// then served from cache, instead of on every request (QA D5a F5-3).
export function generateStaticParams() {
  return [];
}

type Props = { params: Promise<{ locale: string; country: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale, country } = await params;
  const c = getPayCountry(country);
  if (!c) return {};
  const t = await getTranslations({ locale, namespace: "payCountry" });
  const data = await getCountryPay(c.iso, locale);
  const where = inCountry(c.iso, locale);
  const o = data.overall;
  return {
    title: t("metaTitle", { where }),
    description: data.indexable && o
      ? t("metaDescription", { where, median: usd(o.median), low: usd(o.p25), high: usd(o.p75), priced: o.n })
      : t("metaDescriptionFew", { where, open: data.open }),
    alternates: indexAlternates(locale, `pay/${c.slug}`, data.indexable),
    // A median from fewer than MIN_N priced roles is not published, so the page stays out of the index (SEO-26).
    robots: data.indexable ? undefined : { index: false, follow: true },
  };
}

export default async function CountryPayPage({ params }: Props) {
  const { locale, country } = await params;
  setRequestLocale(locale);
  const c = getPayCountry(country);
  if (!c) notFound();
  const t = await getTranslations("payCountry");
  const data = await getCountryPay(c.iso, locale);
  const where = inCountry(c.iso, locale);
  const o = data.overall;
  const date = formatDate(data.lastUpdated ?? new Date(), locale);
  // No open role at all: no counts in the sentence (never "0 open roles", QA D5a F5-7).
  const answer = data.open === 0
    ? t("answerNone", { date, where })
    : data.indexable && o
    ? t("answer", { date, open: data.open, worldwide: data.worldwide, where, priced: o.n, median: usd(o.median), low: usd(o.p25), high: usd(o.p75), lowest: usd(o.lowest), highest: usd(o.highest) })
    : t("answerFew", { date, open: data.open, worldwide: data.worldwide, where, priced: o?.n ?? 0, min: MIN_N });
  const facet = getCountryFacet(c.slug);
  const url = localizedUrl(locale, `pay/${c.slug}`);

  const jsonLd = [
    breadcrumbJsonLd([
      { name: "SOJI", url: localizedUrl(locale) },
      { name: t("eyebrow"), url: localizedUrl(locale, "pay-index") },
      { name: countryLabel(c.iso, locale), url },
    ]),
    ...(data.indexable && o
      ? [{
          "@context": "https://schema.org",
          "@type": "Dataset",
          name: t("datasetName", { where }),
          description: answer,
          url,
          inLanguage: locale,
          isAccessibleForFree: true,
          spatialCoverage: { "@type": "Country", name: countryLabel(c.iso, "en") },
          ...(data.lastUpdated && { dateModified: data.lastUpdated.toISOString() }),
          creator: { "@type": "Organization", name: "SOJI", url: SITE_URL },
          measurementTechnique: t("m2"),
          variableMeasured: [
            { "@type": "PropertyValue", name: t("statMedian"), value: Math.round(o.median), unitText: "USD/hour" },
            { "@type": "PropertyValue", name: t("statOpen"), value: data.open },
          ],
        }]
      : []),
  ];

  const stats = [
    { label: t("statOpen"), value: String(data.open) },
    { label: t("statWorldwide"), value: String(data.worldwide) },
    ...(data.indexable && o ? [{ label: t("statMedian"), value: `${usd(o.median)}/h` }, { label: t("statTypical"), value: `${usd(o.p25)}–${usd(o.p75)}/h` }] : []),
  ];

  return (
    <Container className="py-14 sm:py-20">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdString(jsonLd) }} />
      <div className="mx-auto max-w-4xl">
        <p className="text-sm font-semibold uppercase tracking-wide text-accent-strong">{t("eyebrow")}</p>
        <h1 className="font-display mt-2 text-3xl font-semibold text-text sm:text-4xl">{data.open === 0 ? t("h1None", { where }) : t("h1", { where, open: data.open })}</h1>
        <UpdatedLine locale={locale} date={data.lastUpdated} />
        <p className="mt-4 max-w-3xl text-lg leading-relaxed text-text-muted">{answer}</p>

        <dl className="mt-8 grid grid-cols-2 gap-3 sm:grid-cols-4">
          {stats.map((s) => (
            <div key={s.label} className="rounded-2xl border border-line bg-paper-soft p-4">
              <dt className="text-xs leading-snug text-text-muted">{s.label}</dt>
              <dd className="font-display mt-1.5 whitespace-nowrap text-xl font-semibold tabular-nums text-text">{s.value}</dd>
            </div>
          ))}
        </dl>

        <p className="mt-6 flex flex-wrap gap-x-6 gap-y-2 text-sm">
          {facet && (
            <Link href={`/jobs/country/${facet.slug}`} className="font-semibold text-accent-strong hover:underline">{t("seeRoles", { where })} →</Link>
          )}
          <Link href="/pay-index" className="font-semibold text-accent-strong hover:underline">{t("payIndex")} →</Link>
          {/* SEO-28: which roles accept applicants from this country, with the platforms and the CTA. */}
          <Link href={canApplyPath(c.slug)} className="font-semibold text-accent-strong hover:underline">{canApplyCopy(locale).payPageLink(fromCountry(c.iso, locale))} →</Link>
        </p>

        <section className="mt-14">
          <h2 className="font-display text-2xl font-semibold text-text">{t("byFieldTitle", { where })}</h2>
          {data.fields.length > 0 ? (
            <>
              <p className="mt-2 text-sm text-text-muted">{t("byFieldIntro", { min: MIN_N })}</p>
              <PayStatTable
                cols={{ label: t("colField"), roles: t("colRoles"), typical: t("colTypical"), median: t("colMedian") }}
                rows={data.fields.map((f) => ({
                  key: f.category.slug,
                  label: <Link href={`/jobs/category/${f.category.slug}`} className="hover:text-accent-strong hover:underline">{pick(f.category.name, locale)}</Link>,
                  stat: f.stat,
                }))}
              />
            </>
          ) : (
            <p className="mt-2 text-sm text-text-muted">{t("byFieldNone", { min: MIN_N, where })}</p>
          )}
        </section>

        <section className="mt-14 rounded-2xl border border-line bg-paper-soft p-6">
          <h2 className="font-display text-xl font-semibold text-text">{t("methodTitle")}</h2>
          <ul className="mt-4 list-disc space-y-2 pl-5 text-sm leading-relaxed text-text-muted">
            <li>{t("m1", { where })}</li>
            <li>{t("m2")}</li>
            <li>{t("m3")}</li>
          </ul>
        </section>

        <section className="mt-14">
          <h2 className="text-sm font-semibold text-text">{t("otherCountries")}</h2>
          <ul className="mt-3 flex flex-wrap gap-2">
            {PAY_COUNTRIES.filter((x) => x.slug !== c.slug).map((x) => (
              <li key={x.slug}>
                <Link href={`/pay/${x.slug}`} className="inline-flex rounded-full border border-line px-3.5 py-1.5 text-sm text-text-muted transition-colors hover:border-accent/50 hover:text-text">
                  {countryLabel(x.iso, locale)}
                </Link>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </Container>
  );
}

import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Container } from "@/components/container";
import { CompanyLogo } from "@/components/company-logo";
import { JobCard } from "@/components/job-card";
import { ProcessFacts } from "@/components/platform-process-facts";
import { Link } from "@/i18n/navigation";
import { toCardData } from "@/lib/job-collections";
import { companySlug } from "@/lib/job-taxonomy";
import { MIN_N, usd } from "@/lib/pay-index";
import { PLATFORM_SITE, getPlatformPageData, platformAnswer, platformFaq, platformMeta, processLabels, type PlatformT } from "@/lib/platform-page";
import { lastChecked, processRows, type ProcessT } from "@/lib/platform-process";
import { listFormat } from "@/lib/job-extras/extras";
import { pairsFor } from "@/lib/compare";
import { AuthorByline } from "@/components/author-byline";
import { reviewedPageJsonLd } from "@/lib/authors";
import { breadcrumbJsonLd, jsonLdString, localizedPath, localizedUrl, pageAlternates } from "@/lib/seo";
import { formatDate } from "@/lib/utils";

// Same freshness as /platforms and the Pay Index: roles and pay change through the day.
export const revalidate = 300;

export function generateStaticParams() {
  return [];
}

type Params = Promise<{ locale: string; id: string }>;

const isoDate = (locale: string) => (iso: string) => formatDate(new Date(`${iso}T12:00:00Z`), locale);

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { locale, id } = await params;
  const data = await getPlatformPageData(id, locale);
  if (!data) return {};
  const [t, tp] = await Promise.all([getTranslations({ locale, namespace: "platformPage" }), getTranslations({ locale, namespace: "platformProcess" })]);
  const name = data.platform.name;
  const labels = processLabels(data.process, tp as unknown as ProcessT, listFormat(locale, "disjunction"));
  const input = { name, date: "", roles: data.jobs.length, worldwide: data.facts.worldwide, stat: data.stat, process: data.process, labels };
  return {
    title: t("title", { name }),
    description: platformMeta(input, t as unknown as PlatformT),
    // A noindex page (review only: Toloka, Remotasks in production) keeps its canonical but lists no hreflang (QA final F-5).
    alternates: data.state === "index" ? pageAlternates(locale, `platforms/${id}`) : { canonical: localizedPath(locale, `platforms/${id}`) },
    robots: data.state === "index" ? undefined : { index: false, follow: true },
  };
}

/** /platforms/{id} (SEO-19): open roles, pay, payment and screening facts with sources, countries, FAQ. */
export default async function PlatformPage({ params }: { params: Params }) {
  const { locale, id } = await params;
  setRequestLocale(locale);
  const data = await getPlatformPageData(id, locale);
  if (!data) notFound();
  const [t, tp, tl, tool] = await Promise.all([
    getTranslations("platformPage"),
    getTranslations("platformProcess"),
    getTranslations("platforms"),
    getTranslations("compareTool"),
  ]);
  const tt = t as unknown as PlatformT;
  const { platform, jobs, process, review, facts, stat } = data;
  const name = platform.name;
  const date = formatDate(data.lastUpdated ?? new Date(), locale);
  const or = listFormat(locale, "disjunction");
  const labels = processLabels(process, tp as unknown as ProcessT, or);
  const rows = processRows(process, tp as unknown as ProcessT, isoDate(locale), or);
  const input = { name, date, roles: jobs.length, worldwide: facts.worldwide, stat, process, labels };
  const answer = platformAnswer(input, tt);
  const faq = platformFaq(input, tt);
  const hasPay = !!stat && stat.n >= MIN_N;
  const url = localizedUrl(locale, `platforms/${id}`);

  // Author and reviewer (SEO-17, QA final F-3): the reviewed date is the last check of the sourced facts on the page.
  const ta = await getTranslations("author");
  const reviewed = lastChecked([process]) ?? data.lastUpdated ?? new Date();
  const jsonLd = [
    reviewedPageJsonLd(locale, ta("role"), url, t("title", { name }), reviewed),
    {
      "@context": "https://schema.org",
      "@type": "Organization",
      name,
      ...(PLATFORM_SITE[platform.id] && { url: PLATFORM_SITE[platform.id] }),
      description: answer,
    },
    breadcrumbJsonLd([
      { name: "SOJI", url: localizedUrl(locale) },
      { name: tl("h1"), url: localizedUrl(locale, "platforms") },
      { name, url },
    ]),
    {
      "@context": "https://schema.org",
      "@type": "FAQPage",
      mainEntity: faq.map((f) => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } })),
    },
  ];

  return (
    <Container className="py-14 sm:py-20">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdString(jsonLd) }} />
      <Link href="/platforms" className="text-sm font-medium text-text-muted hover:text-text">
        ← {tl("h1")}
      </Link>
      <div className="mt-6 max-w-3xl">
        <div className="flex items-center gap-3">
          <CompanyLogo company={name} />
          <h1 className="font-display text-3xl font-semibold leading-tight text-text sm:text-4xl">{t("title", { name })}</h1>
        </div>
        <AuthorByline locale={locale} reviewed={reviewed} />
        <p className="mt-5 text-lg font-medium leading-relaxed text-text">{answer}</p>
        {review && (
          <p className="mt-4 text-sm">
            <Link href={`/blog/${review.slug}`} className="font-semibold text-accent-strong hover:underline">{t("reviewLink", { name })} →</Link>
          </p>
        )}
      </div>

      <section className="mt-12" aria-labelledby="platform-roles">
        <h2 id="platform-roles" className="font-display text-2xl font-semibold text-text">{t("rolesTitle", { name })}</h2>
        {jobs.length ? (
          <>
            <div className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {jobs.slice(0, 12).map((j) => (
                <JobCard key={j.id} job={toCardData(j)} />
              ))}
            </div>
            {platform.company && (
              <p className="mt-6">
                <Link href={`/jobs/company/${companySlug(platform.company)}`} className="text-sm font-semibold text-accent-strong hover:underline">
                  {t("rolesAll", { count: jobs.length, name })} →
                </Link>
              </p>
            )}
          </>
        ) : (
          <p className="mt-4 text-text-muted">{t("rolesNone", { name })}</p>
        )}
      </section>

      <div className="mt-12 grid gap-6 lg:grid-cols-2">
        <section className="rounded-2xl border border-surface-border bg-surface p-6" aria-labelledby="platform-pay">
          <h2 id="platform-pay" className="font-display text-lg font-semibold text-text">{t("payTitle", { name })}</h2>
          <p className="mt-2 text-sm leading-relaxed text-text-muted">
            {hasPay ? t("payBody", { median: usd(stat!.median), low: usd(stat!.p25), high: usd(stat!.p75), n: stat!.n, date }) : t("payNotEnough", { min: MIN_N, name })}
          </p>
          <p className="mt-3 text-sm">
            <Link href="/pay-index" className="font-medium text-accent-strong hover:underline">{t("payLink")} →</Link>
          </p>
        </section>
        {jobs.length > 0 && (
          <section className="rounded-2xl border border-surface-border bg-surface p-6" aria-labelledby="platform-countries">
            <h2 id="platform-countries" className="font-display text-lg font-semibold text-text">{t("countriesTitle")}</h2>
            <p className="mt-2 text-sm leading-relaxed text-text-muted">
              {facts.countries.length
                ? t("countriesBody", { worldwide: facts.worldwide, count: jobs.length, countries: facts.countries.map((c) => `${c.name} (${c.n})`).join(", ") })
                : t("countriesWorldwideOnly", { worldwide: facts.worldwide, count: jobs.length })}
            </p>
          </section>
        )}
      </div>

      <section className="mt-12 max-w-4xl" aria-labelledby="platform-process">
        <h2 id="platform-process" className="font-display text-2xl font-semibold text-text">{t("processTitle", { name })}</h2>
        {rows.length ? (
          <>
            <ProcessFacts locale={locale} rows={rows} className="mt-5" />
            <p className="mt-3 text-xs text-text-muted">{t("sourcesNote", { name })}</p>
          </>
        ) : (
          <p className="mt-4 text-text-muted">{t("processNone", { name })}</p>
        )}
      </section>

      <section className="mt-12" aria-labelledby="platform-compare">
        <h2 id="platform-compare" className="font-display text-xl font-semibold text-text">{t("compareTitle", { name })}</h2>
        <ul className="mt-4 flex flex-wrap gap-2">
          {pairsFor(platform.id).map((c) => (
            <li key={c.slug}>
              <Link href={`/compare/${c.slug}`} className="inline-flex rounded-full border border-line px-3.5 py-1.5 text-sm text-text-muted transition-colors hover:border-accent/50 hover:text-text">
                {name} vs {c.other.name}
              </Link>
            </li>
          ))}
          <li>
            <Link href={`/tools/compare-platforms?p=${platform.id}`} className="inline-flex rounded-full border border-accent/40 px-3.5 py-1.5 text-sm font-medium text-accent-strong transition-colors hover:border-accent">
              {tool("toolLink")} →
            </Link>
          </li>
        </ul>
      </section>

      <section className="mt-16 max-w-3xl" aria-labelledby="platform-faq">
        <h2 id="platform-faq" className="font-display text-2xl font-semibold text-text">{t("faqTitle", { name })}</h2>
        <dl className="mt-6 space-y-5">
          {faq.map((f) => (
            <div key={f.q}>
              <dt className="font-semibold text-text">{f.q}</dt>
              <dd className="mt-1.5 leading-relaxed text-text-muted">{f.a}</dd>
            </div>
          ))}
        </dl>
      </section>
    </Container>
  );
}

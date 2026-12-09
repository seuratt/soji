import type { Metadata } from "next";
import { UpdatedLine } from "@/components/updated-line";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { AlertCapture } from "@/components/alert-capture";
import { Container } from "@/components/container";
import { Link } from "@/i18n/navigation";
import { getPayIndex, MIN_N, PAY_COUNTRIES, usd, type PayStat } from "@/lib/pay-index";
import { countryLabel } from "@/lib/country-phrases";
import { companySlug, pick } from "@/lib/job-taxonomy";
import { SITE_URL } from "@/lib/site";
import { breadcrumbJsonLd, jsonLdString, localizedUrl, pageAlternates, socialImages } from "@/lib/seo";
import { formatDate } from "@/lib/utils";

export const revalidate = 300;

type Params = Promise<{ locale: string }>;

export function generateStaticParams() {
  return [];
}

function range(s: PayStat) {
  return `${usd(s.p25)}–${usd(s.p75)}`;
}

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "payIndex" });
  const { overall } = await getPayIndex(locale);
  const social = socialImages("What AI training actually pays", "Pay index");
  return {
    title: t("metaTitle"),
    description: overall
      ? t("metaDescription", {
          n: overall.n,
          low: usd(overall.p25),
          high: usd(overall.p75),
          median: usd(overall.median),
        })
      : undefined,
    alternates: pageAlternates(locale, "pay-index"),
    openGraph: { title: t("metaTitle"), ...social.openGraph },
    twitter: { card: "summary_large_image", title: t("metaTitle"), ...social.twitter },
  };
}

type Row = { key: string; label: React.ReactNode; stat: PayStat };

function PayTable({
  rows,
  firstColumn,
  scale,
  t,
}: {
  rows: Row[];
  firstColumn: string;
  scale: number;
  t: Awaited<ReturnType<typeof getTranslations>>;
}) {
  return (
    <div className="mt-5 overflow-x-auto rounded-2xl border border-line">
      <table className="w-full text-left text-sm sm:min-w-[640px]">
        <thead className="bg-paper-soft text-xs uppercase tracking-wide text-text-muted">
          <tr>
            <th className="px-3 py-3 font-semibold sm:px-4">{firstColumn}</th>
            <th className="hidden px-4 py-3 text-right font-semibold sm:table-cell">{t("colRoles")}</th>
            <th className="px-3 py-3 font-semibold sm:px-4">{t("colTypical")}</th>
            <th className="px-3 py-3 text-right font-semibold sm:px-4">{t("colMedian")}</th>
            <th className="hidden px-4 py-3 text-right font-semibold sm:table-cell">{t("colTop")}</th>
          </tr>
        </thead>
        <tbody>
          {rows.map(({ key, label, stat }) => (
            <tr key={key} className="border-t border-line">
              <td className="px-3 py-3 font-medium text-text sm:px-4">
                {label}
                <span className="mt-0.5 block text-xs font-normal text-text-muted sm:hidden">
                  {stat.n} {t("colRoles")}
                </span>
              </td>
              <td className="hidden px-4 py-3 text-right tabular-nums text-text-muted sm:table-cell">{stat.n}</td>
              <td className="px-3 py-3 sm:px-4">
                <div className="font-medium tabular-nums text-text">{range(stat)}</div>
                <div className="relative mt-1.5 h-1.5 w-full max-w-40 rounded-full bg-line" aria-hidden="true">
                  <div
                    className="absolute h-1.5 rounded-full bg-accent"
                    style={{
                      left: `${(stat.p25 / scale) * 100}%`,
                      width: `${Math.max(((stat.p75 - stat.p25) / scale) * 100, 2)}%`,
                    }}
                  />
                  <div
                    className="absolute -top-0.5 h-2.5 w-0.5 rounded bg-text"
                    style={{ left: `${(stat.median / scale) * 100}%` }}
                  />
                </div>
              </td>
              <td className="px-3 py-3 text-right font-semibold tabular-nums text-text sm:px-4">{usd(stat.median)}</td>
              <td className="hidden px-4 py-3 text-right tabular-nums text-text-muted sm:table-cell">{usd(stat.top)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export default async function PayIndexPage({ params }: { params: Params }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("payIndex");
  const tc = await getTranslations("payCountry");
  const data = await getPayIndex(locale);
  const { overall, fields, platforms, scopes, levels, lastUpdated } = data;

  if (!overall) {
    return (
      <Container className="py-14 sm:py-20">
        <h1 className="font-display text-3xl font-semibold text-text sm:text-4xl">{t("title")}</h1>
      </Container>
    );
  }

  const calculated = formatDate(new Date(), locale);
  // Bars show the typical range, so the scale follows the highest 75th percentile (the Top 10% is shown as a number).
  const scale = Math.ceil(Math.max(...fields.map((f) => f.stat.p75), overall.p75) / 25) * 25;
  const params0 = { n: overall.n, low: usd(overall.p25), high: usd(overall.p75), median: usd(overall.median), min: MIN_N, date: calculated };

  // 40–60 word answer with live numbers and the date (SEO-16); it also answers the first FAQ question.
  const answer = t("answer", { ...params0, top: usd(overall.top) });
  const faq: { q: string; a: string }[] = [{ q: t("q1"), a: answer }];
  if (fields.length >= 3) {
    const [f1, f2, f3] = fields;
    faq.push({
      q: t("q2"),
      a: t("a2", {
        f1: pick(f1.category.name, locale),
        m1: usd(f1.stat.median),
        f2: pick(f2.category.name, locale),
        m2: usd(f2.stat.median),
        f3: pick(f3.category.name, locale),
        m3: usd(f3.stat.median),
        min: MIN_N,
      }),
    });
  }
  if (platforms.length >= 2) {
    const [p1, p2] = platforms;
    faq.push({
      q: t("q3"),
      a: t("a3", { p1: p1.name, m1: usd(p1.stat.median), n1: p1.stat.n, p2: p2.name, m2: usd(p2.stat.median), n2: p2.stat.n }),
    });
  }
  faq.push({ q: t("q4"), a: t("a4") });

  const url = localizedUrl(locale, "pay-index");
  const jsonLd = [
    breadcrumbJsonLd([
      { name: "SOJI", url: localizedUrl(locale) },
      { name: t("eyebrow"), url },
    ]),
    {
      "@context": "https://schema.org",
      "@type": "Dataset",
      name: t("title"),
      description: t("metaDescription", params0),
      url,
      inLanguage: locale,
      isAccessibleForFree: true,
      dateModified: (lastUpdated ?? new Date()).toISOString(),
      creator: { "@type": "Organization", name: "SOJI", url: SITE_URL },
      measurementTechnique: t("m4"),
      variableMeasured: [
        { "@type": "PropertyValue", name: t("colMedian"), value: Math.round(overall.median), unitText: "USD/hour" },
        { "@type": "PropertyValue", name: t("statRoles"), value: overall.n },
      ],
    },
    {
      "@context": "https://schema.org",
      "@type": "FAQPage",
      mainEntity: faq.map((f) => ({
        "@type": "Question",
        name: f.q,
        acceptedAnswer: { "@type": "Answer", text: f.a },
      })),
    },
  ];

  const stats = [
    { label: t("statRoles"), value: String(overall.n) },
    { label: t("statMedian"), value: `${usd(overall.median)}/h` },
    { label: t("statTypical"), value: `${usd(overall.p25)}–${usd(overall.p75)}/h` },
    { label: t("statTop"), value: `${usd(overall.top)}/h` },
    { label: t("statMax"), value: `${usd(overall.highest)}/h` },
  ];

  const scopeRows: Row[] = [];
  if (scopes.worldwide && scopes.worldwide.n >= MIN_N) {
    scopeRows.push({ key: "ww", label: t("scopeWorldwide"), stat: scopes.worldwide });
  }
  if (scopes.restricted && scopes.restricted.n >= MIN_N) {
    scopeRows.push({ key: "rs", label: t("scopeRestricted"), stat: scopes.restricted });
  }

  return (
    <Container className="py-14 sm:py-20">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdString(jsonLd) }} />

      <div className="mx-auto max-w-4xl">
        <p className="text-sm font-semibold uppercase tracking-wide text-accent-strong">{t("eyebrow")}</p>
        <h1 className="font-display mt-2 text-3xl font-semibold text-text sm:text-5xl">{t("title")}</h1>
        <UpdatedLine locale={locale} date={lastUpdated ?? null} />
        <p className="mt-4 max-w-3xl text-lg font-medium leading-relaxed text-text">{answer}</p>
        <p className="mt-4 max-w-3xl text-lg leading-relaxed text-text-muted">{t("intro", params0)}</p>

        <dl className="mt-8 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
          {stats.map((s) => (
            <div key={s.label} className="rounded-2xl border border-line bg-paper-soft p-4">
              <dt className="text-xs leading-snug text-text-muted">{s.label}</dt>
              <dd className="font-display mt-1.5 whitespace-nowrap text-xl font-semibold tabular-nums text-text sm:text-2xl">{s.value}</dd>
            </div>
          ))}
        </dl>
        {/* Onda 1 (2026-12-08): low rates stay, with the range and what the median counts. */}
        <p className="mt-4 max-w-3xl text-sm leading-relaxed text-text-muted">{t("rangeNote", { low: usd(overall.lowest), high: usd(overall.highest) })}</p>

        <p className="mt-6 text-sm">
          <span className="text-text-muted">{t("calcPromo")}</span>{" "}
          <Link href="/freelance-calculator" className="font-semibold text-accent-strong hover:underline">
            {t("calcPromoLink")} →
          </Link>
        </p>

        <AlertCapture context="pay-index" variant="inline" source="top" locale={locale} />

        <section className="mt-14 rounded-2xl border border-surface-border bg-surface p-6">
          <h2 className="font-display text-xl font-semibold text-text">{t("citeTitle")}</h2>
          <p className="mt-2 text-sm text-text-muted">{t("citeBody")}</p>
          <p className="mt-4 text-xs font-semibold uppercase tracking-wide text-text-muted">{t("citeAs")}</p>
          <pre className="mt-1.5 overflow-x-auto whitespace-pre-wrap rounded-xl border border-line bg-white/[0.03] p-3 text-xs text-text select-all">{`SOJI Pay Index, ${calculated}. ${SITE_URL}/pay-index`}</pre>
          <p className="mt-4 text-xs font-semibold uppercase tracking-wide text-text-muted">{t("embedLabel")}</p>
          <pre className="mt-1.5 overflow-x-auto whitespace-pre-wrap rounded-xl border border-line bg-white/[0.03] p-3 text-xs text-text select-all">{`<a href="${SITE_URL}/pay-index"><img src="${SITE_URL}/feed/pay-index-chart.svg" alt="Median listed pay by field, SOJI Pay Index" width="640"></a>`}</pre>
          <p className="mt-4 text-sm">
            <a href="/feed/pay-index.json" className="font-semibold text-accent-strong hover:underline">
              {t("dataLabel")} →
            </a>
          </p>
        </section>

        <section className="mt-14">
          <h2 className="font-display text-2xl font-semibold text-text">{t("byFieldTitle")}</h2>
          <p className="mt-2 text-sm text-text-muted">{t("byFieldIntro", { min: MIN_N })}</p>
          <PayTable
            t={t}
            scale={scale}
            firstColumn={t("colField")}
            rows={fields.map((f) => ({
              key: f.category.slug,
              label: (
                <Link href={`/jobs/category/${f.category.slug}`} className="hover:text-accent-strong hover:underline">
                  {pick(f.category.name, locale)}
                </Link>
              ),
              stat: f.stat,
            }))}
          />
        </section>

        {platforms.length > 0 && (
          <section className="mt-14">
            <h2 className="font-display text-2xl font-semibold text-text">{t("byPlatformTitle")}</h2>
            <p className="mt-2 text-sm text-text-muted">{t("byPlatformIntro")}</p>
            <PayTable
              t={t}
              scale={scale}
              firstColumn={t("colPlatform")}
              rows={platforms.map((p) => ({
                key: p.name,
                label: (
                  <Link
                    href={`/jobs/company/${companySlug(p.name)}`}
                    className="hover:text-accent-strong hover:underline"
                  >
                    {p.name}
                  </Link>
                ),
                stat: p.stat,
              }))}
            />
          </section>
        )}

        {scopeRows.length === 2 && (
          <section className="mt-14">
            <h2 className="font-display text-2xl font-semibold text-text">{t("byEligibilityTitle")}</h2>
            <PayTable t={t} scale={scale} firstColumn={t("colGroup")} rows={scopeRows} />
          </section>
        )}

        <section className="mt-14">
          <h2 className="font-display text-2xl font-semibold text-text">{t("thresholdTitle")}</h2>
          <p className="mt-2 text-sm text-text-muted">{t("thresholdIntro")}</p>
          <div className="mt-5 overflow-x-auto rounded-2xl border border-line">
            <table className="w-full min-w-[480px] text-left text-sm">
              <thead className="bg-paper-soft text-xs uppercase tracking-wide text-text-muted">
                <tr>
                  <th className="px-4 py-3 font-semibold">{t("colLevel")}</th>
                  <th className="px-4 py-3 text-right font-semibold">{t("colRoles")}</th>
                  <th className="px-4 py-3 text-right font-semibold">{t("colShare")}</th>
                  <th className="px-4 py-3" />
                </tr>
              </thead>
              <tbody>
                {levels.map((l) => (
                  <tr key={l.level} className="border-t border-line">
                    <td className="px-4 py-3 font-medium text-text">{t("atLeast", { amount: `$${l.level}` })}</td>
                    <td className="px-4 py-3 text-right tabular-nums text-text-muted">{l.count}</td>
                    <td className="px-4 py-3 text-right font-semibold tabular-nums text-text">{Math.round(l.share * 100)}%</td>
                    <td className="px-4 py-3 text-right">
                      <Link href={`/jobs/pay/${l.level}`} className="text-accent-strong hover:underline">
                        {t("viewRoles")} →
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        {/* SEO-26: one page per country (links help them get crawled). */}
        <section className="mt-14">
          <h2 className="font-display text-2xl font-semibold text-text">{tc("byCountryTitle")}</h2>
          <ul className="mt-4 flex flex-wrap gap-2">
            {PAY_COUNTRIES.map((x) => (
              <li key={x.slug}>
                <Link href={`/pay/${x.slug}`} className="inline-flex rounded-full border border-line px-3.5 py-1.5 text-sm text-text-muted transition-colors hover:border-accent/50 hover:text-text">
                  {countryLabel(x.iso, locale)}
                </Link>
              </li>
            ))}
          </ul>
        </section>

        <section className="mt-14 rounded-2xl border border-line bg-paper-soft p-6">
          <h2 className="font-display text-xl font-semibold text-text">{t("methodologyTitle")}</h2>
          <ul className="mt-4 list-disc space-y-2 pl-5 text-sm leading-relaxed text-text-muted">
            {(["m1", "m2", "m3", "m4"] as const).map((k) => (
              <li key={k}>{t(k)}</li>
            ))}
            <li>{t("m5", { min: MIN_N })}</li>
            <li>{t("m6", { date: calculated })}</li>
          </ul>
          <h3 className="mt-6 text-sm font-semibold text-text">{t("limitsTitle")}</h3>
          <p className="mt-1.5 text-sm leading-relaxed text-text-muted">{t("limitsBody")}</p>
        </section>

        <div className="mt-14">
          <AlertCapture context="leadmagnet" source="payindex" locale={locale} />
        </div>

        <section className="mt-14">
          <h2 className="font-display text-2xl font-semibold text-text">{t("faqTitle")}</h2>
          <dl className="mt-6 space-y-5">
            {faq.map((f) => (
              <div key={f.q}>
                <dt className="font-semibold text-text">{f.q}</dt>
                <dd className="mt-1.5 leading-relaxed text-text-muted">{f.a}</dd>
              </div>
            ))}
          </dl>
        </section>

        <div className="mt-14 rounded-2xl bg-ink p-8 text-text-inverse">
          <h2 className="font-display text-2xl font-semibold">{t("ctaTitle")}</h2>
          <Link
            href="/jobs"
            className="mt-5 inline-flex rounded-full bg-accent-button px-6 py-3 text-sm font-semibold text-white hover:opacity-90"
          >
            {t("ctaButton")} →
          </Link>
        </div>
      </div>
    </Container>
  );
}

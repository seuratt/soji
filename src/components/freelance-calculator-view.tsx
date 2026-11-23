import { getTranslations } from "next-intl/server";
import { ProCta } from "@/components/pro/pro-promo";
import { Container } from "@/components/container";
import { FreelanceCalculator } from "@/components/freelance-calculator";
import { Link } from "@/i18n/navigation";
import { COUNTRIES, defaultParams } from "@/lib/tax/countries";
import { getRates } from "@/lib/tax/fx";
import type { Country } from "@/lib/tax/types";
import { breadcrumbJsonLd, jsonLdString, localizedUrl } from "@/lib/seo";

const EXAMPLE = { hourly: 60, hours: 30, weeks: 48 };

/** Shared by /freelance-calculator (country picked by language) and /freelance-calculator/<country>. */
export async function FreelanceCalculatorView({ locale, country, countryPage }: { locale: string; country: Country; countryPage: boolean }) {
  const t = await getTranslations({ locale, namespace: "calc" });
  const { rates, live } = await getRates();
  const names = new Intl.DisplayNames([locale], { type: "region" });
  const countryName = names.of(country.code) ?? country.code;
  const path = countryPage ? `freelance-calculator/${country.slug}` : "freelance-calculator";
  const url = localizedUrl(locale, path);

  // Worked example from the same engine the calculator uses, so the page text always matches the numbers.
  const regime = country.regimes[0];
  const usdGross = EXAMPLE.hourly * EXAMPLE.hours * EXAMPLE.weeks;
  const gross = usdGross * (rates[country.currency] ?? 1);
  const result = regime.compute(gross, defaultParams(regime));
  const isCost = (id: string) => id === "expenses" || id === "accounting" || id === "retirement";
  const taxLines = result.lines.filter((l) => l.amount > 0 && !isCost(l.id));
  const taxes = taxLines.reduce((s, l) => s + l.amount, 0);
  const costs = result.lines.filter((l) => l.amount > 0 && isCost(l.id)).reduce((s, l) => s + l.amount, 0);
  const net = gross - taxes - costs;
  const money = (n: number, currency = country.currency) => new Intl.NumberFormat(locale, { style: "currency", currency, maximumFractionDigits: 0 }).format(n);
  const pct = (n: number) => new Intl.NumberFormat(locale, { style: "percent", maximumFractionDigits: 0 }).format(n);
  const items = taxLines.map((l) => (l.name ? `${t(`lines.${l.id}`)} (${l.name})` : t(`lines.${l.id}`))).join(", ");

  const faq = [1, 2, 3, 4].map((n) => ({ q: t(`q${n}`), a: t(`a${n}`) }));
  if (countryPage) {
    faq.unshift(
      { q: t("cq1", { country: countryName }), a: t("ca1", { taxes: money(taxes), rate: pct(gross > 0 ? taxes / gross : 0) }) },
      { q: t("cq2", { country: countryName }), a: t("ca2", { items, source: country.source.label }) },
    );
  }

  const jsonLd = [
    breadcrumbJsonLd([
      { name: "SOJI", url: localizedUrl(locale) },
      { name: t("eyebrow"), url: localizedUrl(locale, "freelance-calculator") },
      ...(countryPage ? [{ name: countryName, url }] : []),
    ]),
    {
      "@context": "https://schema.org",
      "@type": "WebApplication",
      name: countryPage ? t("metaTitleCountry", { country: countryName, year: country.taxYear }) : t("metaTitle"),
      description: countryPage ? t("metaDescCountry", { country: countryName, year: country.taxYear }) : t("metaDescription"),
      url,
      applicationCategory: "FinanceApplication",
      operatingSystem: "Any",
      inLanguage: locale,
      offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
    },
    { "@context": "https://schema.org", "@type": "FAQPage", mainEntity: faq.map((f) => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } })) },
  ];

  return (
    <Container className="py-14 sm:py-20">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdString(jsonLd) }} />
      <p className="text-sm font-semibold uppercase tracking-wide text-accent-strong">{t("eyebrow")}</p>
      <h1 className="font-display mt-2 text-3xl font-semibold text-text sm:text-5xl">{countryPage ? t("countryTitle", { country: countryName }) : t("title")}</h1>
      <p className="mt-4 max-w-3xl text-lg leading-relaxed text-text-muted">
        {countryPage ? t("countryIntro", { country: countryName, year: country.taxYear, regimes: country.regimes.map((r) => r.name).join(", ") }) : t("intro")}
      </p>

      {/* key remounts the client state when the country changes */}
      <FreelanceCalculator key={country.slug} rates={rates} liveRates={live} countryCode={country.code} />

      {countryPage && (
        <section className="mt-16 max-w-3xl">
          <h2 className="font-display text-2xl font-semibold text-text">{t("exampleTitle")}</h2>
          <p className="mt-3 leading-relaxed text-text-muted">
            {t("example", {
              hourly: money(EXAMPLE.hourly, "USD"),
              hours: EXAMPLE.hours,
              country: countryName,
              gross: money(gross),
              net: money(net),
              pct: pct(gross > 0 ? net / gross : 0),
              taxes: money(taxes),
            })}
          </p>
          <h2 className="font-display mt-10 text-2xl font-semibold text-text">{t("includedTitle")}</h2>
          <p className="mt-3 leading-relaxed text-text-muted">{t("included", { items })}</p>
          <h2 className="font-display mt-10 text-2xl font-semibold text-text">{t("regimesTitle")}</h2>
          <ul className="mt-3 space-y-3 text-text-muted">
            {country.regimes.map((r) => (
              <li key={r.id}>
                <strong className="text-text">{r.name}</strong>
                <span className="mt-1 block text-sm leading-relaxed">{r.detail}</span>
              </li>
            ))}
          </ul>
        </section>
      )}

      <div className="mt-16 max-w-3xl">
        <ProCta locale={locale} kind="calculator" />
      </div>

      <section className="mt-16 max-w-3xl">
        <h2 className="font-display text-2xl font-semibold text-text">{t("faqTitle")}</h2>
        <dl className="mt-5 space-y-5">
          {faq.map((f) => (
            <div key={f.q}>
              <dt className="font-semibold text-text">{f.q}</dt>
              <dd className="mt-1.5 leading-relaxed text-text-muted">{f.a}</dd>
            </div>
          ))}
        </dl>
      </section>

      <nav className="mt-16" aria-label={t("otherCountries")}>
        <h2 className="font-display text-2xl font-semibold text-text">{countryPage ? t("otherCountries") : t("allCountries")}</h2>
        <ul className="mt-4 flex flex-wrap gap-2">
          {COUNTRIES.filter((c) => c.code !== country.code || !countryPage).map((c) => (
            <li key={c.code}>
              <Link href={`/freelance-calculator/${c.slug}`} className="inline-block rounded-full border border-line px-4 py-2 text-sm text-text-muted transition-colors hover:border-accent/50 hover:text-text">
                {names.of(c.code)}
              </Link>
            </li>
          ))}
        </ul>
      </nav>
    </Container>
  );
}

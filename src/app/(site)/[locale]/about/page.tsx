import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Container } from "@/components/container";
import { pageAlternates } from "@/lib/seo";
import { Link } from "@/i18n/navigation";
import { AlertCapture } from "@/components/alert-capture";
import { getSiteStats } from "@/lib/site-stats";
import { getSiteNumbers, updatedStamp } from "@/lib/site-numbers";
import { numbersCopy } from "@/lib/site-numbers-copy";
import { roughFigure } from "@/lib/pro/site-stats";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "seo" });
  return {
    title: t("aboutTitle"),
    description: t("aboutDescription"),
    alternates: pageAlternates(locale, "about"),
  };
}

export default async function AboutPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("about");
  const tHome = await getTranslations("home");
  const stats = await getSiteStats();
  // Onda 2: the open roles come from the one daily summary (site-numbers.ts), like the home and /pro.
  const daily = await getSiteNumbers().catch(() => null);
  const nc = numbersCopy(locale);
  const openFigure = daily ? roughFigure(daily.total, locale) : null;
  const numbers = [
    { value: openFigure ?? String(stats.open), label: t("numOpen") },
    ...(stats.verifiedToday > 0 ? [{ value: String(stats.verifiedToday), label: t("numVerified") }] : []),
    ...(stats.median ? [{ value: `${stats.median.value}/h`, label: t("numMedian", { n: stats.median.n }) }] : []),
    ...(stats.subscribers ? [{ value: String(stats.subscribers), label: t("numSubscribers") }] : []),
  ];

  return (
    <Container className="py-14 sm:py-20">
      <div className="mx-auto max-w-2xl">
        <h1 className="font-display text-3xl font-semibold text-text sm:text-4xl">
          {t("title")}
        </h1>
        <p className="mt-3 text-text-muted">{t("subtitle")}</p>

        <div className="prose-article mt-10">
          <h2>{t("whatTitle")}</h2>
          <p>{t("whatBody")}</p>

          <h2 id="apply" className="scroll-mt-24">{t("applyTitle")}</h2>
          <p>{t("applyBody")}</p>

          <h2>{t("howTitle")}</h2>
          <p>{t("howBody")}</p>

          <h2>{t("whyTitle")}</h2>
          <p>{t("whyBody")}</p>

          <h2 id="method" className="scroll-mt-24">{t("methodTitle")}</h2>
          <p>{t("methodBody")}</p>

          <h2>{t("commitmentTitle")}</h2>
          <p>{t("commitmentBody")}</p>
        </div>

        <div className="mt-10 grid grid-cols-2 gap-4 sm:grid-cols-4">
          {numbers.map((n) => (
            <div key={n.label}>
              <div className="font-display text-3xl font-semibold text-text">{n.value}</div>
              <div className="mt-1 text-xs text-text-muted">{n.label}</div>
            </div>
          ))}
        </div>
        {daily && openFigure && (
          <p className="mt-4 text-xs text-text-muted">
            {nc.updated.replace("{date}", updatedStamp(daily.at))} · {nc.figureBasis}
          </p>
        )}

        <div className="mt-10">
          <AlertCapture context="home" source="about" locale={locale} />
        </div>

        <div className="mt-10">
          <Link
            href="/jobs"
            className="inline-flex rounded-full bg-ink px-5 py-2.5 text-sm font-semibold text-text-inverse hover:bg-ink-soft"
          >
            {tHome("ctaButton")} →
          </Link>
        </div>
      </div>
    </Container>
  );
}

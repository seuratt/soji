import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { FreelanceCalculatorView } from "@/components/freelance-calculator-view";
import { COUNTRY_BY_SLUG } from "@/lib/tax/countries";
import { pageAlternates, socialImages } from "@/lib/seo";

export const revalidate = 21600;

type Params = Promise<{ locale: string; country: string }>;

export function generateStaticParams() {
  return [];
}

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { locale, country: slug } = await params;
  const country = COUNTRY_BY_SLUG.get(slug);
  if (!country) return {};
  const t = await getTranslations({ locale, namespace: "calc" });
  const name = new Intl.DisplayNames([locale], { type: "region" }).of(country.code) ?? country.code;
  const title = t("metaTitleCountry", { country: name, year: country.taxYear });
  const social = socialImages(t("countryTitle", { country: name }), t("eyebrow"));
  return {
    title,
    description: t("metaDescCountry", { country: name, year: country.taxYear }),
    alternates: pageAlternates(locale, `freelance-calculator/${country.slug}`),
    openGraph: { title, ...social.openGraph },
    twitter: { card: "summary_large_image", title, ...social.twitter },
  };
}

export default async function FreelanceCountryPage({ params }: { params: Params }) {
  const { locale, country: slug } = await params;
  setRequestLocale(locale);
  const country = COUNTRY_BY_SLUG.get(slug);
  if (!country) notFound();
  return <FreelanceCalculatorView locale={locale} country={country} countryPage />;
}

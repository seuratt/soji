import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { FreelanceCalculatorView } from "@/components/freelance-calculator-view";
import { COUNTRY_BY_CODE } from "@/lib/tax/countries";
import { pageAlternates, socialImages } from "@/lib/seo";

// Exchange rates refresh through this window; tax rules change once a year.
export const revalidate = 21600;

type Params = Promise<{ locale: string }>;

const DEFAULT_COUNTRY: Record<string, string> = { en: "US", pt: "BR", es: "ES", fr: "FR", de: "DE", it: "IT", hi: "IN" };

export function generateStaticParams() {
  return [];
}

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "calc" });
  const social = socialImages(t("title"), t("eyebrow"));
  return {
    title: t("metaTitle"),
    description: t("metaDescription"),
    alternates: pageAlternates(locale, "freelance-calculator"),
    openGraph: { title: t("metaTitle"), ...social.openGraph },
    twitter: { card: "summary_large_image", title: t("metaTitle"), ...social.twitter },
  };
}

export default async function FreelanceCalculatorPage({ params }: { params: Params }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const country = COUNTRY_BY_CODE.get(DEFAULT_COUNTRY[locale] ?? "US")!;
  return <FreelanceCalculatorView locale={locale} country={country} countryPage={false} />;
}

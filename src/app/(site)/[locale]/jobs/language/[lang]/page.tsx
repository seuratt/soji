import type { Metadata } from "next";
import { setRequestLocale } from "next-intl/server";
import { FacetView, facetMetadata } from "@/components/facet-pages";

export const revalidate = 300;

type Params = Promise<{ locale: string; lang: string }>;

// Empty list: pages are generated on first request, then cached (ISR).
export function generateStaticParams() {
  return [];
}

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { locale, lang } = await params;
  return facetMetadata("language", lang, locale, 1);
}

export default async function Page({ params }: { params: Params }) {
  const { locale, lang } = await params;
  setRequestLocale(locale);
  return <FacetView kind="language" facetKey={lang} locale={locale} page={1} />;
}

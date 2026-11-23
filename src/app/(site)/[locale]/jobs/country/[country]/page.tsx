import type { Metadata } from "next";
import { setRequestLocale } from "next-intl/server";
import { FacetView, facetMetadata } from "@/components/facet-pages";

export const revalidate = 300;

type Params = Promise<{ locale: string; country: string }>;

// Empty list: pages are generated on first request, then cached (ISR).
export function generateStaticParams() {
  return [];
}

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { locale, country } = await params;
  return facetMetadata("country", country, locale, 1);
}

export default async function Page({ params }: { params: Params }) {
  const { locale, country } = await params;
  setRequestLocale(locale);
  return <FacetView kind="country" facetKey={country} locale={locale} page={1} />;
}

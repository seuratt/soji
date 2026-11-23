import type { Metadata } from "next";
import { setRequestLocale } from "next-intl/server";
import { FacetView, facetMetadata, resolvePage } from "@/components/facet-pages";

export const revalidate = 300;

type Params = Promise<{ locale: string; country: string; n: string }>;

export function generateStaticParams() {
  return [];
}

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { locale, country, n } = await params;
  const page = Number(n);
  return Number.isInteger(page) && page > 1 ? facetMetadata("country", country, locale, page) : {};
}

export default async function PageN({ params }: { params: Params }) {
  const { locale, country, n } = await params;
  setRequestLocale(locale);
  const page = resolvePage(n, locale, `jobs/country/${country}`);
  return <FacetView kind="country" facetKey={country} locale={locale} page={page} />;
}

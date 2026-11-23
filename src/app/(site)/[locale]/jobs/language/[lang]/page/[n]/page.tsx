import type { Metadata } from "next";
import { setRequestLocale } from "next-intl/server";
import { FacetView, facetMetadata, resolvePage } from "@/components/facet-pages";

export const revalidate = 300;

type Params = Promise<{ locale: string; lang: string; n: string }>;

export function generateStaticParams() {
  return [];
}

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { locale, lang, n } = await params;
  const page = Number(n);
  return Number.isInteger(page) && page > 1 ? facetMetadata("language", lang, locale, page) : {};
}

export default async function PageN({ params }: { params: Params }) {
  const { locale, lang, n } = await params;
  setRequestLocale(locale);
  const page = resolvePage(n, locale, `jobs/language/${lang}`);
  return <FacetView kind="language" facetKey={lang} locale={locale} page={page} />;
}

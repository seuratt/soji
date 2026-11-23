import type { Metadata } from "next";
import { setRequestLocale } from "next-intl/server";
import { CategoryView, categoryMetadata, resolvePage } from "@/components/collection-pages";

export const revalidate = 300;

// Empty list: nothing is built ahead of time; each page is generated on first request, then cached (ISR).
export function generateStaticParams() {
  return [];
}

type Params = Promise<{ locale: string; category: string; n: string }>;

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { locale, category, n } = await params;
  const page = Number(n);
  return Number.isInteger(page) && page > 1 ? categoryMetadata(locale, category, page) : {};
}

export default async function CategoryPageN({ params }: { params: Params }) {
  const { locale, category, n } = await params;
  setRequestLocale(locale);
  const page = resolvePage(n, locale, `jobs/category/${category}`);
  return <CategoryView locale={locale} category={category} page={page} />;
}

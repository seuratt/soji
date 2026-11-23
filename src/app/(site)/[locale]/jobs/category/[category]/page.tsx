import type { Metadata } from "next";
import { setRequestLocale } from "next-intl/server";
import { CategoryView, categoryMetadata } from "@/components/collection-pages";

export const revalidate = 300;

// Empty list: nothing is built ahead of time; each page is generated on first request, then cached (ISR).
export function generateStaticParams() {
  return [];
}

type Params = Promise<{ locale: string; category: string }>;

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { locale, category } = await params;
  return categoryMetadata(locale, category, 1);
}

export default async function CategoryPage({ params }: { params: Params }) {
  const { locale, category } = await params;
  setRequestLocale(locale);
  return <CategoryView locale={locale} category={category} page={1} />;
}

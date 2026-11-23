import type { Metadata } from "next";
import { setRequestLocale } from "next-intl/server";
import { CompanyView, companyMetadata } from "@/components/collection-pages";

export const revalidate = 300;

// Empty list: nothing is built ahead of time; each page is generated on first request, then cached (ISR).
export function generateStaticParams() {
  return [];
}

type Params = Promise<{ locale: string; company: string }>;

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { locale, company } = await params;
  return companyMetadata(locale, company, 1);
}

export default async function CompanyPage({ params }: { params: Params }) {
  const { locale, company } = await params;
  setRequestLocale(locale);
  return <CompanyView locale={locale} company={company} page={1} />;
}

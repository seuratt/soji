import type { Metadata } from "next";
import { setRequestLocale } from "next-intl/server";
import { CompanyView, companyMetadata, resolvePage } from "@/components/collection-pages";

export const revalidate = 300;

// Empty list: nothing is built ahead of time; each page is generated on first request, then cached (ISR).
export function generateStaticParams() {
  return [];
}

type Params = Promise<{ locale: string; company: string; n: string }>;

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { locale, company, n } = await params;
  const page = Number(n);
  return Number.isInteger(page) && page > 1 ? companyMetadata(locale, company, page) : {};
}

export default async function CompanyPageN({ params }: { params: Params }) {
  const { locale, company, n } = await params;
  setRequestLocale(locale);
  const page = resolvePage(n, locale, `jobs/company/${company}`);
  return <CompanyView locale={locale} company={company} page={page} />;
}

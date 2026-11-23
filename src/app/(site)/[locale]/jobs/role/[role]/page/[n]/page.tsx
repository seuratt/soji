import type { Metadata } from "next";
import { setRequestLocale } from "next-intl/server";
import { RoleView, resolvePage, roleMetadata } from "@/components/collection-pages";

export const revalidate = 300;

export function generateStaticParams() {
  return [];
}

type Params = Promise<{ locale: string; role: string; n: string }>;

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { locale, role, n } = await params;
  const page = Number(n);
  return Number.isInteger(page) && page > 1 ? roleMetadata(locale, role, page) : {};
}

export default async function RolePageN({ params }: { params: Params }) {
  const { locale, role, n } = await params;
  setRequestLocale(locale);
  const page = resolvePage(n, locale, `jobs/role/${role}`);
  return <RoleView locale={locale} role={role} page={page} />;
}

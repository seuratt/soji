import type { Metadata } from "next";
import { setRequestLocale } from "next-intl/server";
import { RoleView, roleMetadata } from "@/components/collection-pages";

export const revalidate = 300;

// Empty list: nothing is built ahead of time; each page is generated on first request, then cached (ISR).
export function generateStaticParams() {
  return [];
}

type Params = Promise<{ locale: string; role: string }>;

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { locale, role } = await params;
  return roleMetadata(locale, role, 1);
}

export default async function RolePage({ params }: { params: Params }) {
  const { locale, role } = await params;
  setRequestLocale(locale);
  return <RoleView locale={locale} role={role} page={1} />;
}

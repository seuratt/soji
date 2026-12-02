import { APP_COPY, appLocale } from "@/lib/app/copy";
import { HelpHomePage } from "@/components/app/v2/screens/help/help-pages";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  return { title: APP_COPY[appLocale((await params).locale)].nav.help };
}

/** APP-532 A: Ajuda (articles, requests). */
export default async function HelpPage({ params, searchParams }: { params: Promise<{ locale: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const locale = appLocale((await params).locale);
  const q = (await searchParams).q;
  const query = (Array.isArray(q) ? q[0] : q ?? "").slice(0, 80);
  return <HelpHomePage locale={locale} query={query} />;
}

import { SupportScreen } from "@/components/app/support-screen";
import { HelpCenter } from "@/components/app/help-center";
import { APP_COPY, appLocale, appPath } from "@/lib/app/copy";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  return { title: APP_COPY[appLocale((await params).locale)].nav.help };
}

export default async function HelpPage({ params, searchParams }: { params: Promise<{ locale: string }>; searchParams: Promise<{ q?: string | string[] }> }) {
  const locale = appLocale((await params).locale);
  const q = (await searchParams).q;
  const query = (Array.isArray(q) ? q[0] : q ?? "").slice(0, 80);
  return (
    <SupportScreen locale={locale} before={
      <HelpCenter locale={locale} query={query} action={appPath(locale, "/help")} supportHref={appPath(locale, "/help/new")}
        articleHref={(slug) => appPath(locale, `/help/artigo/${slug}`)} />
    } />
  );
}

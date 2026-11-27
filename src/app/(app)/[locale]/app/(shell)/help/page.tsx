import { SupportScreen } from "@/components/app/support-screen";
import { HelpCenter } from "@/components/app/help-center";
import { APP_COPY, appLocale, appPath } from "@/lib/app/copy";
import { currentUiVersion } from "@/lib/app/v2-redirect-server";
import { pageReady } from "@/lib/app/v2-screens";
import { toSearchParams } from "@/lib/app/v2-redirects";
import { HelpHomePage } from "@/components/app/v2/screens/help/help-pages";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  return { title: APP_COPY[appLocale((await params).locale)].nav.help };
}

export default async function HelpPage({ params, searchParams }: { params: Promise<{ locale: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const locale = appLocale((await params).locale);
  const q = (await searchParams).q;
  const query = (Array.isArray(q) ? q[0] : q ?? "").slice(0, 80);
  const raw = await searchParams;
  // APP-532 A: Ajuda v2 (V2_PAGES.help; development: `?v2ready=help`).
  if ((await currentUiVersion()) === "v2" && pageReady("help", toSearchParams(raw))) {
    return <HelpHomePage locale={locale} query={query} />;
  }
  return (
    <SupportScreen locale={locale} before={
      <HelpCenter locale={locale} query={query} action={appPath(locale, "/help")} supportHref={appPath(locale, "/help/new")}
        articleHref={(slug) => appPath(locale, `/help/artigo/${slug}`)} />
    } />
  );
}

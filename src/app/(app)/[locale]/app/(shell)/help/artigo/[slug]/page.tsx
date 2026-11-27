import { notFound } from "next/navigation";
import { HelpArticleView } from "@/components/app/help-center";
import { appLocale, appPath } from "@/lib/app/copy";
import { helpArticle } from "@/lib/app/help-articles";
import { currentUiVersion } from "@/lib/app/v2-redirect-server";
import { pageReady } from "@/lib/app/v2-screens";
import { HelpArticlePage as HelpArticleV2Page } from "@/components/app/v2/screens/help/help-pages";
import { toSearchParams, type SearchInput } from "@/lib/app/v2-redirects";

type Props = { params: Promise<{ locale: string; slug: string }>; searchParams: Promise<SearchInput> };

export async function generateMetadata({ params }: Pick<Props, "params">) {
  const { locale, slug } = await params;
  return { title: helpArticle(slug)?.body[appLocale(locale)].title };
}

/** APP-144 · Help article in the App; "Open a request" comes with the article's category already chosen. */
export default async function HelpArticlePage({ params, searchParams }: Props) {
  const { locale: raw, slug } = await params;
  const locale = appLocale(raw);
  const article = helpArticle(slug);
  if (!article) notFound();
  if ((await currentUiVersion()) === "v2" && pageReady("help", toSearchParams(await searchParams))) return <HelpArticleV2Page locale={locale} article={article} />;
  return <HelpArticleView locale={locale} article={article} backHref={appPath(locale, "/help")}
    supportHref={appPath(locale, `/help/new?category=${article.category}`)} />;
}

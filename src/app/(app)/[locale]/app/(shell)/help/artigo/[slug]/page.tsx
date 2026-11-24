import { notFound } from "next/navigation";
import { HelpArticleView } from "@/components/app/help-center";
import { appLocale, appPath } from "@/lib/app/copy";
import { helpArticle } from "@/lib/app/help-articles";

type Props = { params: Promise<{ locale: string; slug: string }> };

export async function generateMetadata({ params }: Props) {
  const { locale, slug } = await params;
  return { title: helpArticle(slug)?.body[appLocale(locale)].title };
}

/** APP-144 · Help article in the App; "Open a request" comes with the article's category already chosen. */
export default async function HelpArticlePage({ params }: Props) {
  const { locale: raw, slug } = await params;
  const locale = appLocale(raw);
  const article = helpArticle(slug);
  if (!article) notFound();
  return <HelpArticleView locale={locale} article={article} backHref={appPath(locale, "/help")}
    supportHref={appPath(locale, `/help/new?category=${article.category}`)} />;
}

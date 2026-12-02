import { notFound } from "next/navigation";
import { appLocale } from "@/lib/app/copy";
import { helpArticle } from "@/lib/app/help-articles";
import { HelpArticlePage as HelpArticleV2Page } from "@/components/app/v2/screens/help/help-pages";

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
  return <HelpArticleV2Page locale={locale} article={article} />;
}

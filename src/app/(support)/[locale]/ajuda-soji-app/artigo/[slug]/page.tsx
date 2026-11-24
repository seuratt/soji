import { notFound } from "next/navigation";
import { HelpArticleView } from "@/components/app/help-center";
import { appLocale } from "@/lib/app/copy";
import { HELP_UI, helpArticle } from "@/lib/app/help-articles";
import { externalSupportPath } from "@/lib/app/support-mail";

type Props = { params: Promise<{ locale: string; slug: string }> };

export async function generateMetadata({ params }: Props) {
  const { locale, slug } = await params;
  return { title: helpArticle(slug, { publicOnly: true })?.body[appLocale(locale)].title };
}

/** APP-144 · Public copy of the articles that make sense without a session (no account data involved). */
export default async function PublicHelpArticlePage({ params }: Props) {
  const { locale: raw, slug } = await params;
  const locale = appLocale(raw);
  const article = helpArticle(slug, { publicOnly: true });
  if (!article) notFound();
  const base = externalSupportPath(locale);
  return <HelpArticleView locale={locale} article={article} backHref={base} supportHref={base} supportLabel={HELP_UI[locale].publicOpen} />;
}

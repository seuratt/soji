import { prisma } from "./prisma";
import { mergedInto } from "./article-merges";
import { compareForArticle } from "./compare";

function pickTranslation<T extends { locale: string }>(
  translations: T[],
  locale: string,
) {
  return (
    translations.find((t) => t.locale === locale) ??
    translations.find((t) => t.locale === "en") ??
    translations[0]
  );
}

export async function getPublishedArticles(locale: string) {
  const articles = await prisma.article.findMany({
    where: { published: true },
    include: { translations: true },
    orderBy: { publishedAt: "desc" },
  });

  // Merged duplicates (traffic plan P4) redirect, so they leave every list, feed and sitemap.
  return articles
    // Articles that moved to a comparison page (SEO-20) redirect as well.
    .filter((article) => !mergedInto(article.slug) && !compareForArticle(article.slug))
    .map((article) => ({
      ...article,
      translation: pickTranslation(article.translations, locale),
    }));
}

export async function getArticleBySlug(slug: string, locale: string) {
  const article = await prisma.article.findUnique({
    where: { slug },
    include: { translations: true },
  });
  if (!article) return null;
  return { ...article, translation: pickTranslation(article.translations, locale) };
}

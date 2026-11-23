import { prisma } from "./prisma";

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

  return articles.map((article) => ({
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

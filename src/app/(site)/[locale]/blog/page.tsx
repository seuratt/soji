import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Container } from "@/components/container";
import { pageAlternates } from "@/lib/seo";
import { ArticleCard } from "@/components/article-card";
import { getPublishedArticles } from "@/lib/articles";
import { AlertCapture } from "@/components/alert-capture";
import { BlogTabs } from "@/components/blog-tabs";

// Cached for 5 minutes; publishing/archiving content purges it immediately.
export const revalidate = 300;

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "seo" });
  return {
    title: t("blogTitle"),
    description: t("blogDescription"),
    alternates: pageAlternates(locale, "blog"),
  };
}

export default async function BlogPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);

  const t = await getTranslations("blog");
  const articles = await getPublishedArticles(locale);

  return (
    <Container className="py-14 sm:py-20">
      <div className="max-w-2xl">
        <h1 className="font-display text-3xl font-semibold text-text sm:text-4xl">
          {t("title")}
        </h1>
        <p className="mt-3 text-text-muted">{t("subtitle")}</p>
      </div>

      <BlogTabs articles={articles.map((a) => a.slug)} />

      <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {articles.slice(0, 6).map((article) => (
          <ArticleCard
            key={article.id}
            slug={article.slug}
            title={article.translation?.title ?? ""}
            excerpt={article.translation?.excerpt ?? ""}
            publishedAt={article.publishedAt}
            locale={locale}
          />
        ))}
      </div>

      <div className="my-10 max-w-3xl">
        <AlertCapture context="article" variant="inline" source="blog-index" locale={locale} />
      </div>

      <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {articles.slice(6).map((article) => (
          <ArticleCard
            key={article.id}
            slug={article.slug}
            title={article.translation?.title ?? ""}
            excerpt={article.translation?.excerpt ?? ""}
            publishedAt={article.publishedAt}
            locale={locale}
          />
        ))}
      </div>
    </Container>
  );
}

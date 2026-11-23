import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { ArticleCard } from "@/components/article-card";
import { BlogTabs } from "@/components/blog-tabs";
import { Container } from "@/components/container";
import { Link } from "@/i18n/navigation";
import { getPublishedArticles } from "@/lib/articles";
import { clusterOf, isCluster } from "@/lib/blog-clusters";
import { breadcrumbJsonLd, jsonLdString, localizedUrl, pageAlternates } from "@/lib/seo";

export const revalidate = 300;

type Params = Promise<{ locale: string; cat: string }>;

export function generateStaticParams() {
  return [];
}

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { locale, cat } = await params;
  if (!isCluster(cat)) return {};
  const t = await getTranslations({ locale, namespace: "blog" });
  return {
    title: t(`clusters.${cat}.name`),
    description: t(`clusters.${cat}.intro`),
    alternates: pageAlternates(locale, `blog/category/${cat}`),
  };
}

export default async function BlogCategoryPage({ params }: { params: Params }) {
  const { locale, cat } = await params;
  if (!isCluster(cat)) notFound();
  setRequestLocale(locale);
  const t = await getTranslations("blog");
  const all = await getPublishedArticles(locale);
  const articles = all.filter((a) => clusterOf(a.slug) === cat);
  if (articles.length === 0) notFound();

  const breadcrumbs = breadcrumbJsonLd([
    { name: "SOJI", url: localizedUrl(locale) },
    { name: t("title"), url: localizedUrl(locale, "blog") },
    { name: t(`clusters.${cat}.name`), url: localizedUrl(locale, `blog/category/${cat}`) },
  ]);

  return (
    <Container className="py-14 sm:py-20">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdString(breadcrumbs) }} />
      <Link href="/blog" className="text-sm font-medium text-text-muted hover:text-text">
        ← {t("backToGuides")}
      </Link>
      <div className="mt-6 max-w-2xl">
        <h1 className="font-display text-3xl font-semibold text-text sm:text-4xl">{t(`clusters.${cat}.name`)}</h1>
        <p className="mt-3 text-text-muted">{t(`clusters.${cat}.intro`)}</p>
      </div>
      <BlogTabs active={cat} articles={all.map((a) => a.slug)} />
      <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {articles.map((article) => (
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

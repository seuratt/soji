import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Container } from "@/components/container";
import { Link } from "@/i18n/navigation";
import { ArticleCard } from "@/components/article-card";
import { AuthorAvatar } from "@/components/author-avatar";
import { getPublishedArticles } from "@/lib/articles";
import { articleUnderTest } from "@/lib/platform-article-facts";
import { AUTHOR, AUTHOR_PATH, authorPerson } from "@/lib/authors";
import { breadcrumbJsonLd, jsonLdString, localizedUrl, pageAlternates } from "@/lib/seo";

// The bio is static and the article list changes when a guide is published (which purges the cache); an hour is plenty.
export const revalidate = 3600;

export function generateStaticParams() {
  return [];
}

type Params = Promise<{ locale: string }>;

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "author" });
  return {
    // The name already says SOJI: no " — SOJI" suffix from the layout template.
    title: { absolute: t("metaTitle") },
    description: t("metaDescription"),
    alternates: pageAlternates(locale, AUTHOR_PATH),
    openGraph: { type: "profile", title: t("metaTitle"), description: t("metaDescription"), url: localizedUrl(locale, AUTHOR_PATH) },
  };
}

/** Author page (SEO-17): who writes and reviews SOJI's guides, and the guides themselves in this language. */
export default async function AuthorPage({ params }: { params: Params }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("author");
  const nav = await getTranslations("nav");
  // Guides Pedro signs: every published article written in this language, except those still in the merge/control tests.
  const articles = (await getPublishedArticles(locale)).filter((a) => a.translation?.locale === locale && !articleUnderTest(a.slug)).slice(0, 30);

  const jsonLd = [
    {
      "@context": "https://schema.org",
      "@type": "ProfilePage",
      url: localizedUrl(locale, AUTHOR_PATH),
      name: t("metaTitle"),
      inLanguage: locale,
      mainEntity: { ...authorPerson(locale, t("role")), description: `${t("bio1")} ${t("bio2")}` },
    },
    breadcrumbJsonLd([
      { name: "SOJI", url: localizedUrl(locale) },
      { name: nav("about"), url: localizedUrl(locale, "about") },
      { name: AUTHOR.name, url: localizedUrl(locale, AUTHOR_PATH) },
    ]),
  ];

  return (
    <Container className="py-14 sm:py-20">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdString(jsonLd) }} />
      <div className="mx-auto max-w-2xl">
        <Link href="/about" className="text-sm font-medium text-text-muted hover:text-text">
          ← {nav("about")}
        </Link>
        <div className="mt-6 flex items-center gap-4">
          <AuthorAvatar size={72} />
          <div>
            <h1 className="font-display text-3xl font-semibold text-text sm:text-4xl">{AUTHOR.name}</h1>
            <p className="mt-1 text-text-muted">{t("role")}</p>
          </div>
        </div>
        <div className="mt-8 space-y-4 leading-relaxed text-text-muted">
          <p>{t("bio1")}</p>
          <p>{t("bio2")}</p>
        </div>
        <p className="mt-6 text-sm">
          <Link href="/about#method" className="font-semibold text-accent-strong hover:underline">
            {t("methodLink")} →
          </Link>
        </p>
      </div>

      <section className="mx-auto mt-14 max-w-5xl" aria-labelledby="author-articles">
        <h2 id="author-articles" className="font-display text-2xl font-semibold text-text">{t("articlesTitle")}</h2>
        {articles.length ? (
          <div className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {articles.map((a) => (
              <ArticleCard key={a.slug} slug={a.slug} title={a.translation?.title ?? ""} excerpt={a.translation?.excerpt ?? ""} publishedAt={a.publishedAt} locale={locale} />
            ))}
          </div>
        ) : (
          <p className="mt-4 text-text-muted">{t("articlesNone")}</p>
        )}
      </section>
    </Container>
  );
}

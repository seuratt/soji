import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Container } from "@/components/container";
import { Link } from "@/i18n/navigation";
import { GLOSSARY, termText } from "@/lib/glossary";
import { breadcrumbJsonLd, jsonLdString, localizedUrl, pageAlternates } from "@/lib/seo";

// Static text only.
export const revalidate = 3600;

type Props = { params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  const tg = await getTranslations({ locale, namespace: "glossary" });
  return { title: tg("indexMetaTitle"), description: tg("indexMeta"), alternates: pageAlternates(locale, "glossary") };
}

export default async function GlossaryIndexPage({ params }: Props) {
  const { locale } = await params;
  setRequestLocale(locale);
  const tg = await getTranslations("glossary");
  const url = localizedUrl(locale, "glossary");
  const terms = GLOSSARY.map((t) => ({ slug: t.slug, ...termText(t, locale) })).sort((a, b) => a.name.localeCompare(b.name, locale));
  const jsonLd = [
    breadcrumbJsonLd([{ name: "SOJI", url: localizedUrl(locale) }, { name: tg("eyebrow"), url }]),
    {
      "@context": "https://schema.org",
      "@type": "DefinedTermSet",
      name: tg("setName"),
      url,
      inLanguage: locale,
      hasDefinedTerm: terms.map((t) => ({ "@type": "DefinedTerm", name: t.name, description: t.def, url: localizedUrl(locale, `glossary/${t.slug}`) })),
    },
  ];
  return (
    <Container className="py-14 sm:py-20">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdString(jsonLd) }} />
      <div className="mx-auto max-w-3xl">
        <p className="text-sm font-semibold uppercase tracking-wide text-accent-strong">{tg("eyebrow")}</p>
        <h1 className="font-display mt-2 text-3xl font-semibold text-text sm:text-4xl">{tg("indexTitle")}</h1>
        <p className="mt-4 text-lg leading-relaxed text-text-muted">{tg("indexIntro")}</p>
        <dl className="mt-10 space-y-6">
          {terms.map((t) => (
            <div key={t.slug} className="border-t border-line pt-5">
              <dt>
                <Link href={`/glossary/${t.slug}`} className="font-display text-lg font-semibold text-text hover:text-accent-strong hover:underline">{t.name}</Link>
              </dt>
              <dd className="mt-1.5 leading-relaxed text-text-muted">{t.def}</dd>
            </div>
          ))}
        </dl>
      </div>
    </Container>
  );
}

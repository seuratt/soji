import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Container } from "@/components/container";
import { pageAlternates } from "@/lib/seo";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "legal" });
  return { title: t("privacyTitle"), alternates: pageAlternates(locale, "privacy") };
}

/** Inline **bold** labels inside a paragraph. */
function renderInline(text: string) {
  return text.split(/(\*\*[^*]+\*\*)/g).map((part, i) =>
    part.startsWith("**") && part.endsWith("**") ? <strong key={i}>{part.slice(2, -2)}</strong> : part,
  );
}

export default async function PrivacyPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("legal");
  const paragraphs = t.raw("privacyBody") as string[];

  return (
    <Container className="py-14 sm:py-20">
      <div className="mx-auto max-w-2xl">
        <h1 className="font-display text-3xl font-semibold text-text sm:text-4xl">
          {t("privacyTitle")}
        </h1>
        <p className="mt-2 text-sm text-text-muted">{t("privacyUpdated")}</p>
        <div className="prose-article mt-8">
          {paragraphs.map((p, i) =>
            p.startsWith("## ") ? (
              <h2 key={i}>{p.slice(3)}</h2>
            ) : (
              <p key={i}>{renderInline(p)}</p>
            ),
          )}
        </div>
      </div>
    </Container>
  );
}

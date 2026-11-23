import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Container } from "@/components/container";
import { Link } from "@/i18n/navigation";
import { CATEGORY_KEY, CATEGORY_MAX, QUALITY_CATEGORIES } from "@/lib/cv/score";
import { cvAlternates, cvSocial } from "@/lib/cv/seo";

export const revalidate = 3600;

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "cv" });
  return { title: t("method.title"), description: t("method.intro"), ...cvAlternates(locale, "cv-review/method"), ...cvSocial(locale, "cv-review/method", t("method.title"), t("method.intro"), t("meta.ogTag")) };
}

export default async function CvMethodPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("cv");
  return (
    <Container className="py-14 sm:py-20">
      <div className="max-w-2xl">
        <h1 className="font-display text-3xl font-semibold text-text sm:text-4xl">{t("method.title")}</h1>
        <p className="mt-4 text-text-muted">{t("method.intro")}</p>
        <p className="mt-4 text-text-muted">{t("method.how")}</p>
        <h2 className="font-display mt-8 text-xl font-semibold text-text">{t("method.weights")}</h2>
        <ul className="mt-3 space-y-1.5 text-sm text-text">
          {[...QUALITY_CATEGORIES, "E" as const].map((c) => (
            <li key={c} className="flex justify-between border-b border-line py-1.5">
              <span>{t(`result.categories.${CATEGORY_KEY[c]}`)}</span>
              <span className="text-text-muted">{CATEGORY_MAX[c]}</span>
            </li>
          ))}
        </ul>
        <p className="mt-6 text-text-muted">{t("method.rules")}</p>
        <p className="mt-4 text-text-muted">{t("method.limits")}</p>
        <Link href="/cv-review" className="mt-8 inline-block text-sm font-semibold text-accent-strong hover:underline">
          ← {t("method.back")}
        </Link>
      </div>
    </Container>
  );
}

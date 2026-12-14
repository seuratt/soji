import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { PublicCvStudio } from "@/components/cv-studio-public/public-studio";
import { publicStudioCopy } from "@/lib/app/copy-cv-studio-public";
import { appLocale } from "@/lib/app/copy";
import { getAppSettings } from "@/lib/app/settings";
import { localizedUrl } from "@/lib/seo";

/**
 * Public CV Studio (Pedro 2026-12-14): free editor + checker without an account. Off (404) until `cv_studio_public`.
 * EN/PT/ES like the App; other site languages go to the English page.
 */
export const dynamic = "force-dynamic";
type Params = Promise<{ locale: string }>;

const on = async () => (await getAppSettings().catch(() => null))?.cvStudioPublic === true;

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { locale } = await params;
  const l = appLocale(locale);
  const c = publicStudioCopy(l);
  const live = await on();
  return {
    title: c.metaTitle,
    description: c.metaDescription,
    robots: live ? { index: true, follow: true } : { index: false, follow: false },
    alternates: {
      canonical: localizedUrl(l, "cv-review/editor"),
      languages: { en: localizedUrl("en", "cv-review/editor"), pt: localizedUrl("pt", "cv-review/editor"), es: localizedUrl("es", "cv-review/editor"), "x-default": localizedUrl("en", "cv-review/editor") },
    },
  };
}

export default async function PublicStudioPage({ params }: { params: Params }) {
  const { locale } = await params;
  const l = appLocale(locale);
  if (l !== locale) redirect("/cv-review/editor");
  if (!(await on())) notFound();
  return (
    <main className="v2-studio-public-page">
      <PublicCvStudio locale={l} copy={publicStudioCopy(l)} />
    </main>
  );
}

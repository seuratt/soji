import type { Metadata } from "next";
import { setRequestLocale } from "next-intl/server";
import { toolsCopy } from "@/lib/tools/copy";
import { pageAlternates, socialImages } from "@/lib/seo";
import { ToolPage } from "@/components/tools/tool-page";
import { MessageTool } from "@/components/tools/tools";

type Params = Promise<{ locale: string }>;

export function generateStaticParams() {
  return [];
}

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { locale } = await params;
  const c = toolsCopy(locale).message;
  const social = socialImages(c.title, c.eyebrow);
  return {
    title: c.metaTitle,
    description: c.metaDescription,
    alternates: pageAlternates(locale, "tools/application-message"),
    openGraph: { title: c.metaTitle, description: c.metaDescription, ...social.openGraph },
    twitter: { card: "summary_large_image", title: c.metaTitle, ...social.twitter },
  };
}

export default async function ApplicationMessagePage({ params }: { params: Params }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = toolsCopy(locale);
  const c = t.message;
  return (
    <ToolPage locale={locale} t={t} path="/tools/application-message" eyebrow={c.eyebrow} title={c.title} titleSerif={c.titleSerif} intro={c.intro} wide>
      <MessageTool c={c} />
      <p className="mt-6 text-sm text-text-muted">{c.inApp}</p>
    </ToolPage>
  );
}

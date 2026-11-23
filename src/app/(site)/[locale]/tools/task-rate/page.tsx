import type { Metadata } from "next";
import { setRequestLocale } from "next-intl/server";
import { toolsCopy } from "@/lib/tools/copy";
import { pageAlternates, socialImages } from "@/lib/seo";
import { ToolPage } from "@/components/tools/tool-page";
import { TaskRateTool } from "@/components/tools/tools";

type Params = Promise<{ locale: string }>;

export function generateStaticParams() {
  return [];
}

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { locale } = await params;
  const c = toolsCopy(locale).taskRate;
  const social = socialImages(c.title, c.eyebrow);
  return {
    title: c.metaTitle,
    description: c.metaDescription,
    alternates: pageAlternates(locale, "tools/task-rate"),
    openGraph: { title: c.metaTitle, description: c.metaDescription, ...social.openGraph },
    twitter: { card: "summary_large_image", title: c.metaTitle, ...social.twitter },
  };
}

export default async function TaskRatePage({ params }: { params: Params }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = toolsCopy(locale);
  const c = t.taskRate;
  return (
    <ToolPage locale={locale} t={t} path="/tools/task-rate" eyebrow={c.eyebrow} title={c.title} intro={c.intro}>
      <TaskRateTool c={c} locale={locale} />
    </ToolPage>
  );
}

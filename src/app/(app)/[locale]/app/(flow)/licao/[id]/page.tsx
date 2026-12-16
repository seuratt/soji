import { notFound } from "next/navigation";
import { appLocale, appPath } from "@/lib/app/copy";
import { currentAccess } from "@/lib/app/entitlements-server";
import { appSettingsCached, gameSwitchOn } from "@/lib/app/gamification/service";
import { pathOn } from "@/lib/app/avi/path-server";
import { lessonById } from "@/lib/app/avi/lessons-content";
import { AVI_LESSONS_COPY } from "@/lib/app/copy-avi-lessons";
import { LessonPlayer } from "@/components/app/v2/screens/avi/lesson-player";

/** Avi fase 4 · one micro-lesson (docs/AVI_FASE4_MICROLICOES.md). Behind `avi_path`; free for every plan. */
export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ locale: string; id: string }> }) {
  const { locale, id } = await params;
  const l = appLocale(locale);
  return { title: lessonById(id)?.t[l].title ?? AVI_LESSONS_COPY[l].docTitle, robots: { index: false } };
}

export default async function LessonPage({ params }: { params: Promise<{ locale: string; id: string }> }) {
  const { locale, id } = await params;
  const l = appLocale(locale);
  const lesson = lessonById(id);
  if (!lesson || !pathOn(await appSettingsCached().catch(() => null))) notFound();
  const { account } = await currentAccess();
  if (!account) return null;
  const settings = await appSettingsCached();
  const share = (settings.aviSocial || process.env.NODE_ENV === "development") && (await gameSwitchOn(account, settings));
  return <LessonPlayer lesson={lesson} locale={l} t={AVI_LESSONS_COPY[l]} homeHref={appPath(l)} share={share} />;
}

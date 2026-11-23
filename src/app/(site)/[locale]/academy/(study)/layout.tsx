import { setRequestLocale } from "next-intl/server";
import { AcademyTopBar } from "@/components/academy/top-bar";
import { getLearner } from "@/lib/academy/session";
import { getAppSettings } from "@/lib/app/settings";
import { appLocale, appPath } from "@/lib/app/copy";

/** Study pages (modules, my path, exam): the Academy's own shell. The site header, announcement bar, footer and popups step aside (see SiteChrome). */
export default async function StudyLayout({ children, params }: { children: React.ReactNode; params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const learner = await getLearner();
  // Council 2026-11-18: a signed-in learner (same account as the SOJI App) keeps a visible way back to the app, while it is open.
  const appOn = learner ? (await getAppSettings().catch(() => null))?.enabled === true : false;
  return (
    <div className="flex min-h-screen flex-col">
      <AcademyTopBar learner={learner} locale={locale} appHref={appOn ? appPath(appLocale(locale)) : null} />
      <div className="flex-1">{children}</div>
    </div>
  );
}

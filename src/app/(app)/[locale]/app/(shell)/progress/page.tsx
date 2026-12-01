import { notFound } from "next/navigation";
import { currentAccess } from "@/lib/app/entitlements-server";
import { appLocale, appPath } from "@/lib/app/copy";
import { GAME_COPY } from "@/lib/app/copy-gamification";
import { gameVisible, loadGame } from "@/lib/app/gamification/service";
import { ProgressScreen } from "@/components/app/v2/screens/progress/progress-screen";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  return { title: GAME_COPY[appLocale((await params).locale)].progress.title };
}

/**
 * Progresso (APP-554). Only exists while the game switch is on and the person did not hide it (Definições); otherwise
 * it answers 404, so with the switch off the App is exactly as before.
 */
export default async function ProgressPage({ params }: { params: Promise<{ locale: string }> }) {
  const l = appLocale((await params).locale);
  const { account, ent } = await currentAccess();
  if (!account) return null;
  if (!(await gameVisible(account))) notFound();
  const { data } = await loadGame(account, ent, { full: true, base: appPath(l) });
  if (!data.path || !data.calendar || !data.milestones) notFound();
  return (
    <ProgressScreen
      game={{ ...data, path: data.path, calendar: data.calendar, milestones: data.milestones }}
      locale={l}
      links={{ settings: `${appPath(l, "/settings")}#game`, applications: appPath(l, "/applications") }}
    />
  );
}

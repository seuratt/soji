import { currentAccess } from "@/lib/app/entitlements-server";
import { APP_COPY, appLocale, appPath } from "@/lib/app/copy";
import { JOBS_COPY } from "@/lib/app/copy-jobs";
import { TodayScreen } from "@/components/app/v2/screens/today/today-screen";
import { loadTodayV2 } from "@/lib/app/today-v2";
import { loadAviBar } from "@/lib/app/avi/bar";
import { ondaAFor } from "@/lib/app/onda-a-server";
import { ondaCFor } from "@/lib/app/onda-c-server";
import { gameView } from "@/lib/app/gamification/service";
import { invitesModeNow } from "@/lib/app/invites/service";
import { inviteCardVisible } from "@/lib/app/invites/card";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  return { title: APP_COPY[appLocale((await params).locale)].nav.today };
}

/**
 * Hoje (APP-100, v2 APP-521/522/523) for every plan. The free plan gets the set-up banner, its own tasks and recent real
 * jobs with the value hidden (R4.4).
 */
export default async function AppHome({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const l = appLocale((await params).locale);
  const { account, ent } = await currentAccess();
  if (!account) return null;
  // APP-554: missions + weekly ring, from the same cached result as the shell's top bar (once per request, no writes).
  const game = await gameView(account.id, account.email, account.timezone, appPath(l)).catch(() => null);
  const data = await loadTodayV2(account, ent, l, undefined, { game, quick: await ondaAFor(account), ondaC: await ondaCFor(account) });
  // Invites (spec 2026-12-07): the closable card while invites are live; nothing at all with the switch off.
  const invite = inviteCardVisible(await invitesModeNow().catch(() => "off" as const), account.uiTips) ? { href: appPath(l, "/referrals") } : null;
  const withGame = game ? { ...data, gameLinks: { progress: appPath(l, "/progress"), applications: appPath(l, "/applications"), base: appPath(l) } } : data;
  return <TodayScreen data={invite ? { ...withGame, invite } : withGame} jobsCopy={JOBS_COPY[l]} avi={await loadAviBar(account, ent, l).catch(() => null)} />;
}

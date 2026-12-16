import { currentAccess } from "@/lib/app/entitlements-server";
import { APP_COPY, appLocale, appPath } from "@/lib/app/copy";
import { JOBS_COPY } from "@/lib/app/copy-jobs";
import { TodayScreen } from "@/components/app/v2/screens/today/today-screen";
import { loadTodayV2 } from "@/lib/app/today-v2";
import { ondaAFor } from "@/lib/app/onda-a-server";
import { ondaCFor } from "@/lib/app/onda-c-server";
import { appSettingsCached, gameSwitchOn, gameView } from "@/lib/app/gamification/service";
import { invitesModeNow } from "@/lib/app/invites/service";
import { inviteCardVisible } from "@/lib/app/invites/card";
import { pathCreditsThisMonth, lessonDoneOn, pathView } from "@/lib/app/avi/path-server";
import { setupDone } from "@/lib/app/profile-wizard";
import { AVI_PATH_COPY } from "@/lib/app/copy-avi-path";
import { PathToday } from "@/components/app/v2/screens/today/path-today";
import { AviSocial } from "@/components/app/v2/screens/avi/social-cards";
import { friendView, leagueCard } from "@/lib/app/avi/social-server";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  return { title: APP_COPY[appLocale((await params).locale)].nav.today };
}

/**
 * Hoje (APP-100, v2 APP-521/522/523) for every plan; with `avi_path` on, the Avi path (fase 2). The free plan gets the set-up banner, its own tasks and recent real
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
  // Avi fase 2 (docs/AVI_FASE2_CAMINHO.md): with `avi_path` on, Hoje is the path (and skips the job lists it does not show).
  const path = await pathView(account, game).catch(() => null);
  const data = await loadTodayV2(account, ent, l, undefined, { game, quick: await ondaAFor(account), ondaC: await ondaCFor(account), lean: !!path });
  // Invites (spec 2026-12-07): the closable card while invites are live; nothing at all with the switch off.
  const invite = inviteCardVisible(await invitesModeNow().catch(() => "off" as const), account.uiTips) ? { href: appPath(l, "/referrals") } : null;
  const withGame = game ? { ...data, gameLinks: { progress: appPath(l, "/progress"), applications: appPath(l, "/applications"), base: appPath(l) } } : data;
  if (path) {
    const hrefs = {
      profile: appPath(l, setupDone(account) ? "/profile" : "/onboarding"),
      cv: appPath(l, "/cv"),
      jobs: appPath(l, "/jobs"),
      applications: appPath(l, "/applications"),
      interview: appPath(l, "/interview"),
      lesson: appPath(l, "/licao"),
    };
    const [monthCredits, lessonToday] = await Promise.all([pathCreditsThisMonth(account.id).catch(() => 0), game ? lessonDoneOn(account.id, game.today).catch(() => false) : false]);
    // Avi fase 6 (docs/AVI_FASE6_SOCIAL.md): league card / invite and the two-person streak, behind `avi_social`.
    const socialSettings = await appSettingsCached();
    const socialOn = !!game && (socialSettings.aviSocial || process.env.NODE_ENV === "development") && (await gameSwitchOn(account, socialSettings));
    const [league, friend] = socialOn ? await Promise.all([leagueCard(account).catch(() => ({ state: "none" }) as const), friendView(account).catch(() => ({ state: "none", code: null }) as const)]) : [null, null];
    const social = league && friend ? <AviSocial key="avi-social" locale={l} league={league} friend={friend} leagueHref={appPath(l, "/progress")} canInviteFriend={path.hasApplied} /> : null;
    return <PathToday data={withGame} path={path} t={AVI_PATH_COPY[l]} hrefs={hrefs} monthCredits={monthCredits} lessonToday={lessonToday} social={social} />;
  }
  return <TodayScreen data={invite ? { ...withGame, invite } : withGame} jobsCopy={JOBS_COPY[l]} />;
}

import { notFound } from "next/navigation";
import { currentAccess } from "@/lib/app/entitlements-server";
import { appLocale, appPath } from "@/lib/app/copy";
import { GAME_COPY } from "@/lib/app/copy-gamification";
import { baselineMilestones, gameView, withReached } from "@/lib/app/gamification/service";
import { ProgressScreen } from "@/components/app/v2/screens/progress/progress-screen";
import { leagueView, peerView } from "@/lib/app/gamification/phase2-service";
import { invitePage } from "@/lib/app/invites/service";
import { SITE_URL } from "@/lib/site";

export const dynamic = "force-dynamic";

/** M3/G9: the tab title only when the page exists (switch on and not hidden); otherwise the 404's own title. */
export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  const l = appLocale((await params).locale);
  const { account } = await currentAccess();
  const game = account ? await gameView(account.id, account.email, account.timezone, appPath(l)).catch(() => null) : null;
  return game ? { title: GAME_COPY[l].progress.title } : {};
}

/**
 * Progresso (APP-554). Only exists while the game switch is on and the person did not hide it (Definições); otherwise
 * it answers 404, so with the switch off the App is exactly as before. Same cached data as the top bar.
 */
export default async function ProgressPage({ params }: { params: Promise<{ locale: string }> }) {
  const l = appLocale((await params).locale);
  const { account } = await currentAccess();
  if (!account) return null;
  const view = await gameView(account.id, account.email, account.timezone, appPath(l));
  if (!view) notFound();
  // R2-M3: before the first action there is no state row yet; show the history read-only (nothing is written).
  const game = view.hasState ? view : withReached(view, await baselineMilestones(account.id).catch(() => []));
  // Phase 2: the league (≤ 30 rows), the k ≥ 20 snapshot row and the invites section (own switch `app_invites`, live only).
  const [league, peers, invite] = await Promise.all([leagueView(account.id).catch(() => ({ joined: false }) as const), peerView(account.id).catch(() => null), invitePage(account.id).then((v) => (v?.mode === "live" ? v : null)).catch(() => null)]);
  return <ProgressScreen phase2={{ league, peers, invite, origin: SITE_URL }} game={game} locale={l} links={{ settings: `${appPath(l, "/settings")}#game`, applications: appPath(l, "/applications"), base: appPath(l) }} />;
}

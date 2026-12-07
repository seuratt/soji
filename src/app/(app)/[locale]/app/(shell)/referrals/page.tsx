import { notFound } from "next/navigation";
import { currentAccess } from "@/lib/app/entitlements-server";
import { appLocale } from "@/lib/app/copy";
import { INVITES_COPY } from "@/lib/app/copy-invites";
import { invitePage, invitesModeNow } from "@/lib/app/invites/service";
import { InvitesScreen } from "@/components/app/v2/screens/invites/invites-screen";
import { SITE_URL } from "@/lib/site";

export const dynamic = "force-dynamic";

/** The tab title only while the page exists (switch `app_invites` on); otherwise the 404's own title. */
export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  const l = appLocale((await params).locale);
  return (await invitesModeNow().catch(() => "off")) === "off" ? {} : { title: INVITES_COPY[l].page.title };
}

/**
 * Convidar amigos (spec ESPECIFICACAO_CONVITES_2026-12-07 §2). `/app/invite` is taken by the admin's invitation-only sign-up,
 * so the page lives at `/app/referrals`. With `app_invites` off it answers 404 (the App is exactly as before); on with
 * payments off it says invites start with the launch.
 */
export default async function ReferralsPage({ params }: { params: Promise<{ locale: string }> }) {
  const l = appLocale((await params).locale);
  const { account } = await currentAccess();
  if (!account) return null;
  const data = await invitePage(account.id);
  if (!data) notFound();
  return <InvitesScreen data={data} locale={l} origin={SITE_URL} timeZone={account.timezone || undefined} />;
}

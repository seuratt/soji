import { notFound } from "next/navigation";
import { appLocale, appPath } from "@/lib/app/copy";
import { currentAccess } from "@/lib/app/entitlements-server";
import { appSettingsCached, gameSwitchOn } from "@/lib/app/gamification/service";
import { friendInviteInfo } from "@/lib/app/avi/social-server";
import { AVI_SOCIAL_COPY } from "@/lib/app/copy-avi-social";
import { FriendAccept } from "@/components/app/v2/screens/avi/friend-accept";

/** Avi fase 6 · a friend-streak invite (docs/AVI_FASE6_SOCIAL.md). Signed-in only; shows the inviter's first name. */
export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  return { title: AVI_SOCIAL_COPY[appLocale((await params).locale)].friend.page.title, robots: { index: false } };
}

export default async function FriendInvitePage({ params }: { params: Promise<{ locale: string; code: string }> }) {
  const { locale, code } = await params;
  const l = appLocale(locale);
  const settings = await appSettingsCached();
  if (!(settings.aviSocial || process.env.NODE_ENV === "development")) notFound();
  const { account } = await currentAccess();
  if (!account || !(await gameSwitchOn(account, settings))) notFound();
  const info = await friendInviteInfo(account, code.toUpperCase());
  return <FriendAccept locale={l} code={code.toUpperCase()} info={info} homeHref={appPath(l)} />;
}

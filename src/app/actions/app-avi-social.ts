"use server";

import { headers } from "next/headers";
import { revalidatePath } from "next/cache";
import { currentAccess } from "@/lib/app/entitlements-server";
import { appLocale } from "@/lib/app/copy";
import { appSettingsCached, gameSwitchOn } from "@/lib/app/gamification/service";
import { joinLeague } from "@/lib/app/gamification/phase2-service";
import { acceptFriend, ackFriendMilestone, ensureFriendCode, leaveFriend } from "@/lib/app/avi/social-server";
import { FRIEND_CODE_RE, FRIEND_MILESTONES, type InviteInfoWhy } from "@/lib/app/avi/social";
import { invitesOn } from "@/lib/app/invites/service";
import { inviteUrl } from "@/lib/app/invites/rules";
import { appDb } from "@/lib/app/db";

/** Avi fase 6 · social actions (docs/AVI_FASE6_SOCIAL.md). All need sign-in, `avi_social` (or development) and the game on. */
async function gate() {
  const { account } = await currentAccess();
  if (!account) return null;
  const s = await appSettingsCached();
  if (!(s.aviSocial || process.env.NODE_ENV === "development")) return null;
  if (!(await gameSwitchOn(account, s))) return null;
  return account;
}

async function origin() {
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host") ?? "hiring.sojistudio.com";
  const proto = h.get("x-forwarded-proto") ?? (host.startsWith("localhost") ? "http" : "https");
  return `${proto}://${host}`;
}

const friendPath = (locale: string, code: string) => `/${locale === "en" ? "" : `${locale}/`}app/amigo/${code}`;

/** "Convidar um amigo": the person's friend link (created once). */
export async function friendLink(): Promise<{ ok: true; url: string } | { ok: false }> {
  const account = await gate();
  if (!account) return { ok: false };
  const code = await ensureFriendCode(account.id);
  return { ok: true, url: `${await origin()}${friendPath(appLocale(account.locale), code)}` };
}

export async function acceptFriendInvite(code: unknown): Promise<{ ok: true } | { ok: false; why: InviteInfoWhy | "off" }> {
  const account = await gate();
  if (!account) return { ok: false, why: "off" };
  if (typeof code !== "string" || !FRIEND_CODE_RE.test(code)) return { ok: false, why: "invalid" };
  const r = await acceptFriend(account, code);
  if (!r.ok) return r;
  revalidatePath("/", "layout");
  return { ok: true };
}

export async function leaveFriendStreak(): Promise<{ ok: boolean }> {
  const account = await gate();
  if (!account) return { ok: false };
  await leaveFriend(account.id);
  revalidatePath("/", "layout");
  return { ok: true };
}

export async function ackFriendStreakMilestone(m: unknown): Promise<{ ok: boolean }> {
  const account = await gate();
  if (!account || !(FRIEND_MILESTONES as readonly unknown[]).includes(m)) return { ok: false };
  await ackFriendMilestone(account.id, m as number);
  return { ok: true };
}

/** League invite on Hoje → the existing opt-in (placed at the next weekly placement). */
export async function joinLeagueFromToday(): Promise<{ ok: boolean }> {
  const account = await gate();
  if (!account) return { ok: false };
  await joinLeague(account);
  revalidatePath("/", "layout");
  return { ok: true };
}

/** Link that goes with a share: the person's invite link only when invites are on and they already have a code. */
export async function shareLink(): Promise<{ url: string | null }> {
  const account = await gate();
  if (!account || !(await invitesOn().catch(() => false))) return { url: null };
  const code = await appDb().proReferralCode.findUnique({ where: { accountId: account.id }, select: { code: true } });
  return { url: code ? inviteUrl(await origin(), appLocale(account.locale), code.code) : null };
}

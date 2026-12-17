"use server";

import { headers } from "next/headers";
import { currentAccess } from "@/lib/app/entitlements-server";
import { pasteLink, type AviCard, type PasteError } from "@/lib/app/avi/service";
import { followCompany, unfollowCompany, type FollowError } from "@/lib/app/avi/follow";
import { trustedClientIp } from "@/lib/client-ip";
import { createRateLimiter } from "@/lib/rate-limit";

// Avi agent: every link costs outbound requests, so on top of the 30-a-day account cap a burst limit per account and per IP.
const perAccount = createRateLimiter({ limit: 8, windowMs: 60_000, globalLimit: 300 });
const perIp = createRateLimiter({ limit: 20, windowMs: 60_000 });

/** "Colar link" in the Avi bar: reads the ad, stores it, returns the card. */
export async function aviPasteLink(url: string): Promise<{ ok: true; card: AviCard } | { ok: false; error: PasteError | "signed_out" | "slow_down" }> {
  const { account, ent } = await currentAccess();
  if (!account) return { ok: false, error: "signed_out" };
  const ip = trustedClientIp(await headers());
  if (!perAccount.check(account.id).ok || !perIp.check(ip).ok) return { ok: false, error: "slow_down" };
  return pasteLink(account, ent, url);
}

/** "Seguir empresa" from an Avi card (the board comes from the card's ATS address). */
export async function aviFollow(input: { ats: string; board: string }): Promise<{ ok: true; company: string; open: number } | { ok: false; error: FollowError | "signed_out" | "slow_down" }> {
  const { account, ent } = await currentAccess();
  if (!account) return { ok: false, error: "signed_out" };
  if (!perAccount.check(account.id).ok) return { ok: false, error: "slow_down" };
  return followCompany(account, ent, input);
}

export async function aviUnfollow(id: string) {
  const { account } = await currentAccess();
  if (!account) return { ok: false as const };
  return unfollowCompany(account, id);
}

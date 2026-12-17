"use server";

import { after } from "next/server";
import { headers } from "next/headers";
import { currentAccess } from "@/lib/app/entitlements-server";
import { pasteLink, type AviCard, type PasteError } from "@/lib/app/avi/service";
import { requestSearch, runSearch, searchStatus, setWeekly, type SearchError } from "@/lib/app/avi/search";
import { aviFor } from "@/lib/app/avi/service";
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

/** "Procurar fora da base" (2 credits). Runs right after the response; the sheet polls aviSearchStatus. */
export async function aviStartSearch(input: { weekly?: boolean } = {}): Promise<{ ok: true; id: string } | { ok: false; error: SearchError | "signed_out" | "slow_down" }> {
  const { account, ent } = await currentAccess();
  if (!account) return { ok: false, error: "signed_out" };
  if (!perAccount.check(account.id).ok) return { ok: false, error: "slow_down" };
  const r = await requestSearch(account, ent, { weekly: input.weekly === true ? true : undefined });
  if (!r.ok) return r;
  if (!r.existing) after(() => runSearch(r.id).then(() => undefined, () => undefined));
  return { ok: true, id: r.id };
}

export async function aviSearchStatus(id: string) {
  const { account } = await currentAccess();
  if (!account || typeof id !== "string") return null;
  return searchStatus(account.id, id);
}

/** Turns the weekly repeat on or off. */
export async function aviSetWeekly(on: boolean) {
  const { account } = await currentAccess();
  if (!account || !(await aviFor(account))) return { ok: false as const };
  await setWeekly(account.id, on === true);
  return { ok: true as const };
}

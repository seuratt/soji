/**
 * APP-554 phase 2 F2-I5 · the invite landing (`/app/register?ref=CODE`) leaves the code in a first-party cookie, so the
 * invite survives every way of creating the account (the form, Supabase Auth e-mail sign-up, Google/Apple). Edge-safe
 * (used by the proxy): no Node APIs, no database.
 */
export const REFERRAL_COOKIE = "soji_ref";
export const REFERRAL_COOKIE_MAX_AGE = 30 * 24 * 3600;
const CODE = /^[A-Z2-9]{8}$/;

/** A well-formed invite code (8 characters, no look-alikes). */
export const isInviteCode = (v: unknown): v is string => typeof v === "string" && CODE.test(v);

/**
 * F2R2-M2 · the code read from the Supabase user metadata (stored at sign-up), so an e-mail confirmed on another
 * device (without the cookie) still carries the invite.
 */
export function inviteCodeFromMetadata(meta: unknown): string | null {
  const v = meta && typeof meta === "object" ? (meta as { ref?: unknown }).ref : null;
  return isInviteCode(v) ? v : null;
}

/** An invite device signal as stored: the HMAC (64 hex characters), never the raw per-browser id. */
export const isDeviceHash = (v: unknown): v is string => typeof v === "string" && /^[0-9a-f]{64}$/.test(v);

/**
 * Invite device fix 2026-12-07 · the friend's hashed device id read from the Supabase user metadata (stored at sign-up next to
 * the code, like `ref`), so the same-network + same-device check also works for Supabase Auth sign-ups.
 */
export function inviteDeviceFromMetadata(meta: unknown): string | null {
  const v = meta && typeof meta === "object" ? (meta as { devh?: unknown }).devh : null;
  return isDeviceHash(v) ? v : null;
}

/** The invite part of the pending account's metadata: the code, and the device hash only alongside a code (nothing otherwise). */
export function pendingInviteMetadata(ref: unknown, deviceHash: unknown): { ref?: string; devh?: string } {
  if (!isInviteCode(ref)) return {};
  return isDeviceHash(deviceHash) ? { ref, devh: deviceHash } : { ref };
}

/** The code to remember for this request, or null (only on the App's register page, only a well-formed code). */
export function inviteCookieFromRequest(pathname: string, ref: string | null): string | null {
  if (!/^\/(?:(?:pt|es)\/)?app\/register\/?$/.test(pathname)) return null;
  return ref && CODE.test(ref) ? ref : null;
}

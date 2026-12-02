/**
 * APP-554 phase 2 F2-I5 · the invite landing (`/app/register?ref=CODE`) leaves the code in a first-party cookie, so the
 * invite survives every way of creating the account (the form, Supabase Auth e-mail sign-up, Google/Apple). Edge-safe
 * (used by the proxy): no Node APIs, no database.
 */
export const REFERRAL_COOKIE = "soji_ref";
export const REFERRAL_COOKIE_MAX_AGE = 30 * 24 * 3600;
const CODE = /^[A-Z2-9]{8}$/;

/** The code to remember for this request, or null (only on the App's register page, only a well-formed code). */
export function inviteCookieFromRequest(pathname: string, ref: string | null): string | null {
  if (!/^\/(?:(?:pt|es)\/)?app\/register\/?$/.test(pathname)) return null;
  return ref && CODE.test(ref) ? ref : null;
}

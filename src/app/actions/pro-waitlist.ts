"use server";

import { routing } from "@/i18n/routing";
import { senderIp } from "@/lib/academy/session";
import { createRateLimiter } from "@/lib/rate-limit";
import { confirmToken, joinWaitlist, leaveWaitlist, viewToken, type ConfirmView } from "@/lib/pro/waitlist";
import { sampleJobs, type SampleJob } from "@/lib/pro/sample";
import { cleanJobRef, cleanSource, normalizeEmail } from "@/lib/pro/waves";
import { countLandingConversionFromRequest } from "@/lib/landing-conversion";
import { readPublicLaunch } from "@/lib/app/settings";

// Spec §3: 5 sign-ups per IP per hour; a global ceiling so a flood cannot burn the SMTP quota.
const joinLimit = createRateLimiter({ limit: 5, windowMs: 3_600_000, globalLimit: 200 });
const confirmLimit = createRateLimiter({ limit: 20, windowMs: 3_600_000, globalLimit: 2000 });
const sampleLimit = createRateLimiter({ limit: 30, windowMs: 3_600_000, globalLimit: 3000 });

export type JoinResult = { ok: true } | { ok: false; error: "email" | "consent" | "rate" | "mail" | "server" };

export async function joinProWaitlist(fd: FormData): Promise<JoinResult> {
  // Honeypot: a hidden field people never fill. Bots get the same "ok" and nothing is stored or sent.
  if (String(fd.get("company") ?? "").trim()) return { ok: true };
  // Public launch (Pedro 2026-12-07): no new founder seats; new people create an App account at the normal price. No page shows
  // the form then, so only a stale page or a direct call gets here. Links already sent can still be confirmed.
  if (await readPublicLaunch()) return { ok: false, error: "server" };
  const email = normalizeEmail(fd.get("email"));
  if (!email) return { ok: false, error: "email" };
  if (fd.get("consent") !== "on") return { ok: false, error: "consent" };
  if (!joinLimit.check(await senderIp()).ok) return { ok: false, error: "rate" };
  const raw = String(fd.get("locale") ?? "");
  const locale = (routing.locales as readonly string[]).includes(raw) ? raw : routing.defaultLocale;
  try {
    const r = await joinWaitlist({ email, locale, source: cleanSource(fd.get("source")), jobRef: cleanJobRef(fd.get("job")) });
    if (r.mailed) await countLandingConversionFromRequest("pro_signup");
    return r.mailed ? { ok: true } : { ok: false, error: "mail" };
  } catch (e) {
    console.error("pro waitlist join failed", e instanceof Error ? e.message : e);
    return { ok: false, error: "server" };
  }
}

export async function confirmProSeat(token: string): Promise<ConfirmView | { state: "rate" }> {
  if (!confirmLimit.check(await senderIp()).ok) return { state: "rate" };
  try {
    return await confirmToken(token);
  } catch (e) {
    console.error("pro waitlist confirm failed", e instanceof Error ? e.message : e);
    return { state: "invalid" };
  }
}

export async function leaveProWaitlist(token: string): Promise<false | "removed" | "kept"> {
  if (!confirmLimit.check(await senderIp()).ok) return false;
  return leaveWaitlist(token).catch(() => false);
}

/** The 3-job sample shown after the seat is confirmed (only with a confirmed token). Null = rate limit or bad token. */
export async function proSampleJobs(token: string, locale: string, country: string, field: string): Promise<SampleJob[] | null> {
  if (!sampleLimit.check(await senderIp()).ok) return null;
  try {
    if ((await viewToken(token)).state !== "confirmed") return null;
    const loc = (routing.locales as readonly string[]).includes(locale) ? locale : routing.defaultLocale;
    return await sampleJobs(loc, country || null, field || null);
  } catch (e) {
    console.error("pro sample failed", e instanceof Error ? e.message : e);
    return null;
  }
}

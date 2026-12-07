"use server";

import { after } from "next/server";
import { routing } from "@/i18n/routing";
import { senderIp } from "@/lib/academy/session";
import { createRateLimiter } from "@/lib/rate-limit";
import { confirmToken, joinWaitlist, leaveWaitlist, resendConfirmation, viewToken, type ConfirmView } from "@/lib/pro/waitlist";
import { sampleJobs, type SampleJob } from "@/lib/pro/sample";
import { cleanJobRef, cleanSource, normalizeEmail } from "@/lib/pro/waves";
import { countLandingConversionFromRequest } from "@/lib/landing-conversion";
import { readPublicLaunch } from "@/lib/app/settings";
import { appLinks, launchCopy } from "@/lib/pro/launch";

// Spec §3: 5 sign-ups per IP per hour; a global ceiling so a flood cannot burn the SMTP quota.
const joinLimit = createRateLimiter({ limit: 5, windowMs: 3_600_000, globalLimit: 200 });
const confirmLimit = createRateLimiter({ limit: 20, windowMs: 3_600_000, globalLimit: 2000 });
const sampleLimit = createRateLimiter({ limit: 30, windowMs: 3_600_000, globalLimit: 3000 });

/** At the public launch: what the form shows instead of "sent" (same text for everyone, so the answer never reveals who is listed). */
export type LaunchedNotice = { text: string; cta: string; href: string };
export type JoinResult =
  | { ok: true }
  | { ok: false; error: "email" | "consent" | "rate" | "mail" | "server" }
  | { ok: false; error: "launched"; launch: LaunchedNotice };

/**
 * Work that must not change how long the answer takes (QA 2026-12-07, timing enumeration): it runs after the response is sent.
 * Outside a Next request (tests, scripts) `after` throws, so the work starts without being awaited.
 */
function inBackground(work: () => Promise<unknown>) {
  const run = () => work().catch((e) => console.error("pro waitlist background work failed", e instanceof Error ? e.message : e));
  try {
    after(run);
  } catch {
    void run();
  }
}

const launchedNotice = (locale: string): LaunchedNotice => {
  const l = launchCopy(locale);
  return { text: l.closed, cta: l.signup, href: appLinks(locale, "waitlist").signup };
};

export async function joinProWaitlist(fd: FormData): Promise<JoinResult> {
  // Honeypot: a hidden field people never fill. Bots get the same "ok" and nothing is stored or sent.
  if (String(fd.get("company") ?? "").trim()) return { ok: true };
  const launched = await readPublicLaunch();
  const email = normalizeEmail(fd.get("email"));
  if (!email) return { ok: false, error: "email" };
  if (fd.get("consent") !== "on") return { ok: false, error: "consent" };
  if (!joinLimit.check(await senderIp()).ok) return { ok: false, error: "rate" };
  const raw = String(fd.get("locale") ?? "");
  const locale = (routing.locales as readonly string[]).includes(raw) ? raw : routing.defaultLocale;
  // Public launch (Pedro 2026-12-07): no new founder seats; new people create an App account at the normal price. No page shows
  // the form then, so only a stale page or a direct call gets here. QA 2026-12-07: someone already on the list (e.g. their 72 h link
  // expired) still gets a fresh confirmation link, and confirming keeps the group they signed up for. Nothing new is stored, and
  // the answer is the same for everyone, in content and in time: the lookup and the e-mail run after the response.
  if (launched) {
    const input = { email, locale, source: cleanSource(fd.get("source")), jobRef: cleanJobRef(fd.get("job")), existingOnly: true };
    inBackground(() => joinWaitlist(input));
    return { ok: false, error: "launched", launch: launchedNotice(locale) };
  }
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

/**
 * "Send me a new link" on an expired confirmation page. Public launch only (the button is shown only then). Only an expired link
 * of an unconfirmed row renews; the new link and its e-mail are made after the response, so the answer takes the same time.
 */
export async function resendProSeatLink(token: string): Promise<"sent" | "confirmed" | "invalid" | "rate" | "off"> {
  if (!(await readPublicLaunch())) return "off";
  if (!joinLimit.check(await senderIp()).ok) return "rate";
  const view = await viewToken(token).catch(() => ({ state: "invalid" }) as const);
  if (view.state === "confirmed") return "confirmed";
  if (view.state !== "expired") return "invalid";
  inBackground(() => resendConfirmation(token));
  return "sent";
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

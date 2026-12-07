"use server";

import { revalidatePath } from "next/cache";
import { appVisible } from "@/lib/app/gate";
import { currentAccess } from "@/lib/app/entitlements-server";
import { senderIp } from "@/lib/academy/session";
import { createRateLimiter } from "@/lib/rate-limit";
import { confirmLink, joinWaitlist, startLink, type LinkView } from "@/lib/pro/waitlist";
import { normalizeEmail } from "@/lib/pro/waves";
import { getAppSettings, publicLaunchLive } from "@/lib/app/settings";

// Spec 2026-11-19 A13/A14: few e-mails per account (they go to addresses the person typed), plus a global ceiling.
const inviteLimit = createRateLimiter({ limit: 3, windowMs: 3_600_000, globalLimit: 300 });
const linkLimit = createRateLimiter({ limit: 3, windowMs: 3_600_000, globalLimit: 300 });
const pageLimit = createRateLimiter({ limit: 20, windowMs: 3_600_000, globalLimit: 2000 });

export type FounderResult = { ok: true } | { ok: false; error: "signed_out" | "email" | "rate" | "server" | "launched" };

/** "Reserve a founder seat" from inside the app (DEC-9): the normal double opt-in with the account e-mail, source "app". */
export async function joinWaitlistFromApp(): Promise<FounderResult> {
  if (!(await appVisible())) return { ok: false, error: "signed_out" };
  const { account } = await currentAccess();
  if (!account) return { ok: false, error: "signed_out" };
  // Public launch: founder seats are no longer offered (the Plan page hides the invite); new accounts pay the normal price. An
  // account already on the list unconfirmed still gets a fresh link (QA 2026-12-07); otherwise "launched" (the screen says so).
  const launched = publicLaunchLive(await getAppSettings());
  if (!inviteLimit.check(account.id).ok) return { ok: false, error: "rate" };
  const email = normalizeEmail(account.email);
  if (!email) return { ok: false, error: "email" };
  try {
    const r = await joinWaitlist({ email, locale: account.locale, source: "app", ...(launched ? { existingOnly: true } : {}) });
    if (launched && !r.found) return { ok: false, error: "launched" };
    return { ok: true };
  } catch (e) {
    console.error("[app] founder invite failed", e instanceof Error ? e.message : e);
    return { ok: false, error: "server" };
  }
}

/** "I joined the list with another e-mail" (DEC-15). Always the same answer, whether that e-mail is on the list or not. */
export async function linkWaitlistEmail(fd: FormData): Promise<FounderResult> {
  if (!(await appVisible())) return { ok: false, error: "signed_out" };
  const { account } = await currentAccess();
  if (!account) return { ok: false, error: "signed_out" };
  const email = normalizeEmail(fd.get("email"));
  if (!email) return { ok: false, error: "email" };
  if (!linkLimit.check(account.id).ok) return { ok: false, error: "rate" };
  try {
    await startLink(account, email);
    return { ok: true };
  } catch (e) {
    console.error("[app] founder link failed", e instanceof Error ? e.message : e);
    return { ok: false, error: "server" };
  }
}

/** The button on /pro/link/[token]. */
export async function confirmFounderLink(token: string): Promise<LinkView | { state: "rate" }> {
  if (!pageLimit.check(await senderIp()).ok) return { state: "rate" };
  try {
    const v = await confirmLink(token);
    if (v.state === "linked") revalidatePath("/[locale]/app", "layout");
    return v;
  } catch (e) {
    console.error("[app] founder link confirm failed", e instanceof Error ? e.message : e);
    return { state: "invalid" };
  }
}

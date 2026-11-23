"use server";

import { cookies, headers } from "next/headers";
import { redirect, unstable_rethrow } from "next/navigation";
import { ZodError } from "zod";
import { trustedClientIp } from "@/lib/client-ip";
import { appLocale } from "@/lib/app/copy";
import { externalSupportPath } from "@/lib/app/support-mail";
import { SUPPORT_DRAFT_COOKIE, SUPPORT_DRAFT_MS, SUPPORT_LINK_MS, SUPPORT_SESSION_COOKIE } from "@/lib/app/support-external-keys";
import {
  startExternalSupport, resendExternalSupport, requestExternalSupportAccess, confirmExternalSupport, readExternalSupportSession,
  type ExternalRequestResult,
} from "@/lib/app/support-external";
import { replyVerifiedExternalSupportTicket, SupportError } from "@/lib/app/support";

async function safeRequest(callback: (source: string) => Promise<ExternalRequestResult>) {
  try {
    const proxy = { ...process.env, TRUSTED_PROXY_HOPS: process.env.TRUSTED_PROXY_HOPS ?? "1" };
    return await callback(trustedClientIp(await headers(), proxy));
  } catch (error) {
    unstable_rethrow(error);
    return "UNAVAILABLE" as const;
  }
}

type DraftSubmission = { state: ExternalRequestResult; requestKey: string };

export async function submitExternalSupport(locale: string, _prev: DraftSubmission | null, form: FormData): Promise<DraftSubmission> {
  const key = form.get("requestKey");
  const requestKey = typeof key === "string" && /^[a-f0-9-]{36}$/i.test(key) ? key : "";
  const l = appLocale(locale);
  const state = await safeRequest((source) => startExternalSupport({
    requestKey, email: form.get("email"), subject: form.get("subject"), body: form.get("body"),
  }, l, source));
  if (state === "WAITING") {
    const base = externalSupportPath(l);
    (await cookies()).set(SUPPORT_DRAFT_COOKIE, requestKey, {
      httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax",
      path: base, maxAge: SUPPORT_DRAFT_MS / 1000,
    });
    redirect(`${base}?check=1`);
  }
  return { state, requestKey };
}

export async function resendExternalSupportLink(_prev: ExternalRequestResult | null, form: FormData) {
  return safeRequest((source) => resendExternalSupport(form.get("requestKey"), source));
}

export async function requestExternalConversation(_prev: ExternalRequestResult | null, form: FormData) {
  return safeRequest((source) => requestExternalSupportAccess({ email: form.get("email"), reference: form.get("reference") }, source));
}

export async function confirmSupportEmail(token: string) {
  let result: Awaited<ReturnType<typeof confirmExternalSupport>>;
  try {
    result = await confirmExternalSupport(token);
  } catch (error) {
    unstable_rethrow(error);
    if (error instanceof SupportError && error.code === "INTAKE_PAUSED") return "INTAKE_PAUSED";
    return "UNAVAILABLE";
  }
  if (!result) return "EXPIRED";
  const base = externalSupportPath(result.locale);
  (await cookies()).set(SUPPORT_SESSION_COOKIE, result.session, {
    httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: base,
    maxAge: SUPPORT_LINK_MS / 1000,
  });
  redirect(`${base}/conversa/${encodeURIComponent(result.ticketId)}`);
}

export async function replyExternalSupport(ticketId: string, input: { body: string; requestKey: string }) {
  try {
    const token = (await cookies()).get(SUPPORT_SESSION_COOKIE)?.value;
    const verified = await readExternalSupportSession(token, ticketId);
    if (!verified) return "EXPIRED";
    await replyVerifiedExternalSupportTicket(verified.id, ticketId, input);
    return "SENT";
  } catch (error) {
    unstable_rethrow(error);
    if (error instanceof ZodError) return "INVALID";
    if (error instanceof SupportError && error.code === "RESOLVED") return "RESOLVED";
    return "UNAVAILABLE";
  }
}

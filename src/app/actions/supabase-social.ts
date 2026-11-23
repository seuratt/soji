"use server";

import { redirect } from "next/navigation";
import { createRateLimiter } from "@/lib/rate-limit";
import { senderIp } from "@/lib/academy/session";
import { appVisible } from "@/lib/app/gate";
import { getAcademySettings } from "@/lib/academy/settings";
import { isAdminSession } from "@/lib/academy/gate";
import { authAreaPath, availableSocialProviders, startSocialAuth } from "@/lib/app/supabase-auth";
import { safeNext } from "@/lib/app/auth-helpers";

const oauthLimit = createRateLimiter({ limit: 20, windowMs: 15 * 60_000, globalLimit: 3000 });

export async function socialLogin(fd: FormData) {
  const value = fd.get("locale");
  const locale = value === "pt" || value === "es" ? value : "en";
  const area = fd.get("area") === "academy" ? "academy" : "app";
  const provider = fd.get("provider");
  const fail = () => redirect(authAreaPath(locale, area, "/login?auth=error"));
  if (provider !== "google" && provider !== "apple") return fail();
  if (!availableSocialProviders().includes(provider) || !oauthLimit.check(await senderIp()).ok) return fail();
  const allowed = area === "app" ? await appVisible() : (await getAcademySettings()).enabled || await isAdminSession();
  if (!allowed) return fail();

  const rawNext = fd.get("next");
  const next = area === "app" && typeof rawNext === "string" ? safeNext(rawNext) ?? undefined : undefined;
  const url = await startSocialAuth(provider, locale, area, next);
  if (!url) return fail();
  redirect(url);
}

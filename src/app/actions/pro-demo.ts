"use server";

import { routing } from "@/i18n/routing";
import { senderIp } from "@/lib/academy/session";
import { createRateLimiter } from "@/lib/rate-limit";
import { demoMatches, type DemoResult } from "@/lib/pro/demo-match";

/** Onda 2 · /pro demo without an account: 20 tries an hour per address (one answer set is cached 10 minutes for everyone). */
const demoLimit = createRateLimiter({ limit: 20, windowMs: 3_600_000, globalLimit: 3000 });

/** 3 real roles with their compatibility for the demo's answers; null when limited, invalid or failed. No AI, nothing stored. */
export async function proDemoMatches(locale: string, area: string, country: string, mode: string): Promise<DemoResult | null> {
  if (!demoLimit.check(await senderIp()).ok) return null;
  const loc = (routing.locales as readonly string[]).includes(locale) ? locale : routing.defaultLocale;
  try {
    return await demoMatches(loc, String(area).slice(0, 20), String(country).slice(0, 2), String(mode).slice(0, 10));
  } catch (e) {
    console.error("pro demo failed", e instanceof Error ? e.message.slice(0, 160) : e);
    return null;
  }
}

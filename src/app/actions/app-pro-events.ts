"use server";

import { headers } from "next/headers";
import { trustedClientIp } from "@/lib/client-ip";
import { createRateLimiter } from "@/lib/rate-limit";
import { isBot } from "@/lib/page-hit";
import { isProViewEvent } from "@/lib/app/pro-funnel-events";
import { recordProEvent } from "@/lib/app/pro-funnel";

const limit = createRateLimiter({ limit: 40, windowMs: 60_000 });

/** Counts that the plan page, the weekly limit or the "no credits" block was shown. Aggregate only; never throws. */
export async function countProView(name: string, locale: string) {
  if (!isProViewEvent(name)) return;
  try {
    const h = await headers();
    if (isBot(h.get("user-agent")) || !limit.check(trustedClientIp(h)).ok) return;
    await recordProEvent(name, locale);
  } catch {
    /* counting must never break the App */
  }
}

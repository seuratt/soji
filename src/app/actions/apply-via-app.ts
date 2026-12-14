"use server";

import { headers } from "next/headers";
import { prisma } from "@/lib/prisma";
import { normalizeLocale } from "@/i18n/config";
import { trustedClientIp } from "@/lib/client-ip";
import { isApplyAppEvent } from "@/lib/apply-via-app";

const buckets = new Map<string, { n: number; reset: number }>();

/**
 * Funnel of the "apply through the SOJI App" modal (switch apply_via_app), counted in the database like the CV wizard funnel
 * (PageHit, path "event/apply-app/<name>"): one counter per day, no visitor data. Opened, then which button was pressed.
 * Never throws; at most 40 counts a minute per sender.
 */
export async function countApplyAppEvent(name: string, locale: string) {
  if (!isApplyAppEvent(name)) return;
  try {
    const sender = trustedClientIp(await headers());
    const now = Date.now();
    const b = buckets.get(sender);
    if (!b || b.reset < now) {
      if (buckets.size > 5000) buckets.clear();
      buckets.set(sender, { n: 1, reset: now + 60_000 });
    } else if (++b.n > 40) return;
    const { randomUUID } = await import("node:crypto");
    await prisma.$executeRawUnsafe(
      "INSERT INTO `PageHit` (`id`, `day`, `path`, `locale`, `source`, `country`, `count`) VALUES (?, ?, ?, ?, ?, ?, 1) ON DUPLICATE KEY UPDATE `count` = `count` + 1",
      randomUUID(),
      new Date().toISOString().slice(0, 10),
      `event/apply-app/${name}`,
      normalizeLocale(locale),
      "event",
      "--",
    );
  } catch {
    /* counting must never break the modal */
  }
}

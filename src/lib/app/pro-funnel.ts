import { randomUUID } from "node:crypto";
import { prisma } from "@/lib/prisma";
import { normalizeLocale } from "@/i18n/config";
import { PRO_EVENT_PREFIX, isProEvent, proEventPath, proFunnelCounts, type ProFunnelCounts } from "./pro-funnel-events";

/**
 * Adds 1 to a step of the "free account → payment" funnel of the App (PageHit, path "event/pro/<name>"): one counter per day
 * and language, no account and no visitor data. The table is on the site database. Never throws: counting must not stop a payment.
 */
export async function recordProEvent(name: string, locale: string): Promise<void> {
  if (!isProEvent(name)) return;
  try {
    await prisma.$executeRawUnsafe(
      "INSERT INTO `PageHit` (`id`, `day`, `path`, `locale`, `source`, `country`, `count`) VALUES (?, ?, ?, ?, ?, ?, 1) ON DUPLICATE KEY UPDATE `count` = `count` + 1",
      randomUUID(),
      new Date().toISOString().slice(0, 10),
      proEventPath(name),
      normalizeLocale(locale),
      "event",
      "--",
    );
  } catch {
    /* counting must never break the App */
  }
}

/** The funnel over the last `days` days, for the admin. */
export async function readProFunnel(days = 30, now = new Date()): Promise<ProFunnelCounts> {
  const day = new Date(now.getTime() - (days - 1) * 86_400_000).toISOString().slice(0, 10);
  const rows = await prisma.$queryRawUnsafe<{ path: string; n: bigint | number }[]>(
    "SELECT `path`, SUM(`count`) AS n FROM `PageHit` WHERE `day` >= ? AND `path` LIKE ? GROUP BY `path`",
    day,
    `${PRO_EVENT_PREFIX}%`,
  );
  return proFunnelCounts(rows.map((r) => ({ path: r.path, n: Number(r.n) })));
}

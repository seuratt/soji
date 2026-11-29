/**
 * Daily aggregate of conversions per landing-page type (SEO-01). Each conversion adds 1 to the row
 * (day, landingType, source, event): no person, no path, no time of day is stored.
 */
import { randomUUID } from "node:crypto";
import { LANDING_COOKIE, LANDING_EVENTS, LANDING_TYPES, landingTypeOf, parseLandingCookie, type LandingEvent } from "@/lib/landing";

type CookieReader = { get(name: string): { value: string } | undefined };

/**
 * Adds 1 for `event` to the landing type in the visitor's `sj_land` cookie. Without a valid cookie nothing is counted
 * (the landing is unknown). Never throws: counting must not break an apply click or a sign-up.
 */
export async function countLandingConversion(cookies: CookieReader, event: LandingEvent, now = new Date()): Promise<boolean> {
  try {
    const landing = parseLandingCookie(cookies.get(LANDING_COOKIE)?.value);
    if (!landing) return false;
    const { prisma } = await import("@/lib/prisma");
    await prisma.$executeRawUnsafe(
      "INSERT INTO `LandingConversion` (`id`, `day`, `landingType`, `source`, `event`, `count`) VALUES (?, ?, ?, ?, ?, 1) ON DUPLICATE KEY UPDATE `count` = `count` + 1",
      randomUUID(),
      now.toISOString().slice(0, 10),
      landing.type,
      landing.source,
      event,
    );
    return true;
  } catch (e) {
    console.error("[landing] count failed", e instanceof Error ? e.message.slice(0, 160) : "error");
    return false;
  }
}

/** Same as countLandingConversion, reading the cookie of the current server action / route request. */
export async function countLandingConversionFromRequest(event: LandingEvent) {
  try {
    const { cookies } = await import("next/headers");
    return await countLandingConversion(await cookies(), event);
  } catch {
    return false;
  }
}

export type LandingRow = { landingType: string; visits: number; events: Record<string, number>; total: number };

/** Admin table: conversions per landing type and event over the last `days` days, with page views of the same type from PageHit. */
export async function summarizeLandingConversions(days: number): Promise<LandingRow[]> {
  const { prisma } = await import("@/lib/prisma");
  const since = new Date(Date.now() - (days - 1) * 86_400_000).toISOString().slice(0, 10);
  const [conv, hits] = await Promise.all([
    prisma.$queryRawUnsafe<{ landingType: string; event: string; n: bigint | number }[]>(
      "SELECT `landingType`, `event`, SUM(`count`) AS n FROM `LandingConversion` WHERE `day` >= ? GROUP BY `landingType`, `event`",
      since,
    ),
    // Page views per path (PageHit keeps paths without the locale prefix); grouped below by the same landingTypeOf.
    prisma.$queryRawUnsafe<{ path: string; n: bigint | number }[]>(
      "SELECT `path`, SUM(`count`) AS n FROM `PageHit` WHERE `day` >= ? AND `path` NOT LIKE '/feed/%' AND `path` NOT LIKE 'event/%' GROUP BY `path`",
      since,
    ),
  ]);
  return landingTable(conv.map((c) => ({ ...c, n: Number(c.n) })), hits.map((h) => ({ path: h.path, n: Number(h.n) })));
}

/** Pure part of the admin table (tested): one row per landing type that has visits or conversions, most conversions first. */
export function landingTable(conv: { landingType: string; event: string; n: number }[], hits: { path: string; n: number }[]): LandingRow[] {
  const rows = new Map<string, LandingRow>(LANDING_TYPES.map((t) => [t, { landingType: t, visits: 0, events: {}, total: 0 }]));
  for (const h of hits) rows.get(landingTypeOf(h.path))!.visits += h.n;
  for (const c of conv) {
    const row = rows.get(c.landingType);
    if (!row || !(LANDING_EVENTS as readonly string[]).includes(c.event)) continue;
    row.events[c.event] = (row.events[c.event] ?? 0) + c.n;
    row.total += c.n;
  }
  return [...rows.values()].filter((r) => r.visits > 0 || r.total > 0).sort((a, b) => b.total - a.total || b.visits - a.visits);
}

/** Conversions per 100 page views of the type, one decimal; null without visits. */
export const ratePer100 = (n: number, visits: number) => (visits > 0 ? Math.round((n / visits) * 1000) / 10 : null);

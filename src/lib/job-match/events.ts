import { randomUUID } from "node:crypto";
import { prisma } from "@/lib/prisma";
import { routing } from "@/i18n/routing";

/**
 * First-party counters for the match card (GA4 misses visitors who refuse cookies). Stored like the CV Review funnel: one PageHit
 * row per day and event, path "event/match/<name>", no visitor data. "outbound_click" stays where it is (the /go/* routes).
 */
export const MATCH_EVENTS = ["match_card_click", "match_done", "pro_cta_click", "match_popup_click"] as const;
export type MatchEvent = (typeof MATCH_EVENTS)[number];
export const isMatchEvent = (v: unknown): v is MatchEvent => (MATCH_EVENTS as readonly string[]).includes(String(v));
export const matchEventPath = (name: MatchEvent) => `event/match/${name}`;

export async function countMatchEvent(name: MatchEvent, locale: string) {
  const loc = (routing.locales as readonly string[]).includes(locale) ? locale : routing.defaultLocale;
  await prisma
    .$executeRawUnsafe(
      "INSERT INTO `PageHit` (`id`, `day`, `path`, `locale`, `source`, `country`, `count`) VALUES (?, ?, ?, ?, ?, ?, 1) ON DUPLICATE KEY UPDATE `count` = `count` + 1",
      randomUUID(),
      new Date().toISOString().slice(0, 10),
      matchEventPath(name),
      loc,
      "event",
      "--",
    )
    .catch(() => {});
}

/** Totals per event over the last `days` days (admin card). */
export async function matchEventTotals(days = 28): Promise<Record<MatchEvent, number>> {
  const from = new Date(`${new Date(Date.now() - days * 86_400_000).toISOString().slice(0, 10)}T00:00:00Z`);
  const rows = await prisma.pageHit.groupBy({ by: ["path"], where: { day: { gte: from }, path: { in: MATCH_EVENTS.map(matchEventPath) } }, _sum: { count: true } });
  return Object.fromEntries(MATCH_EVENTS.map((ev) => [ev, rows.find((r) => r.path === matchEventPath(ev))?._sum.count ?? 0])) as Record<MatchEvent, number>;
}

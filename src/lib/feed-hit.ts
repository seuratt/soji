/**
 * Counts requests to the public feeds (jobs.json, jobs.xml, llms.txt, Pay Index ...) to learn who reads them.
 * Same promise as the visit counter: only aggregate counts per day, feed, language, client class and country.
 * No IP address, no raw user agent, no identifier. The client class is derived from the user agent and then thrown away.
 * Rows live in `PageHit` under paths starting with `/feed/`; the visit counter leaves them out of its totals.
 */
import { randomUUID } from "node:crypto";
import { countryFromHeaders } from "@/lib/page-hit";
import { ALL_LOCALES } from "@/i18n/config";

export type ClientClass = "ai-crawler" | "search-bot" | "reader" | "script" | "browser" | "other";

const AI_CRAWLER = /gptbot|chatgpt-user|oai-searchbot|claudebot|claude-user|claude-searchbot|anthropic|perplexity|ccbot|bytespider|google-extended|cohere|meta-externalagent|amazonbot|diffbot|youbot|mistral/i;
const SEARCH_BOT = /googlebot|bingbot|duckduckbot|yandex|baiduspider|applebot|slurp|ahrefs|semrush|mj12|dataforseo|petalbot|seznam|bot\b|crawl|spider/i;
const READER = /feedly|inoreader|newsblur|feedbin|netnewswire|reeder|miniflux|tiny tiny rss|rss|feed/i;
const SCRIPT = /curl\/|wget|python|aiohttp|httpx|requests|axios|node-fetch|undici|got\/|go-http|okhttp|java\/|apache-http|libwww|postman|insomnia|apify|scrapy|php|ruby|deno|bun\/|n8n|zapier|make\.com|power automate/i;

/** One coarse class from the user agent; the user agent itself is never stored. */
export function clientClass(ua: string | null | undefined): ClientClass {
  const s = ua ?? "";
  if (!s) return "other";
  if (AI_CRAWLER.test(s)) return "ai-crawler";
  if (READER.test(s)) return "reader";
  if (SEARCH_BOT.test(s)) return "search-bot";
  if (SCRIPT.test(s)) return "script";
  if (/mozilla\//i.test(s)) return "browser";
  return "other";
}

/** Feed names are fixed by the routes, never taken from the request, so rows cannot multiply. */
export type FeedName = "aggregators.xml" | "jobs.json" | "jobs.csv" | "jobs.xml" | "blog.xml" | "pay-index.json" | "pay-index-chart.svg" | "jobs-md" | "llms.txt" | "llms-full.txt" | "mcp" | "pro.md";

export function feedLang(req: Request): string {
  const v = new URL(req.url).searchParams.get("lang");
  return (ALL_LOCALES as readonly string[]).includes(v ?? "") ? (v as string) : "en";
}

/** Records one feed request. Never throws and never delays the response (callers do not await it). */
export async function countFeedRequest(req: Request, name: FeedName): Promise<void> {
  try {
    const { prisma } = await import("@/lib/prisma");
    const day = new Date().toISOString().slice(0, 10);
    await prisma.$executeRawUnsafe(
      "INSERT INTO `PageHit` (`id`, `day`, `path`, `locale`, `source`, `country`, `count`) VALUES (?, ?, ?, ?, ?, ?, 1) ON DUPLICATE KEY UPDATE `count` = `count` + 1",
      randomUUID(),
      day,
      `/feed/${name}`,
      feedLang(req),
      clientClass(req.headers.get("user-agent")),
      countryFromHeaders(req.headers),
    );
  } catch {
    /* counting must never break a feed */
  }
}

export type FeedSummary = {
  days: number;
  total: number;
  byFeed: { label: string; count: number }[];
  byClient: { label: string; count: number }[];
  byCountry: { label: string; count: number }[];
  perDay: { label: string; count: number }[];
};

type Row = { label: string; n: bigint | number };
const toRows = (rows: Row[]) => rows.map((r) => ({ label: r.label, count: Number(r.n) }));

/** Aggregates for the last `days` days (admin only). */
export async function summarizeFeedHits(days = 14): Promise<FeedSummary> {
  const { prisma } = await import("@/lib/prisma");
  const since = new Date(Date.now() - (days - 1) * 86_400_000).toISOString().slice(0, 10);
  const group = (expr: string, limit: number, order = "n DESC") =>
    prisma.$queryRawUnsafe<Row[]>(
      `SELECT ${expr} AS label, SUM(\`count\`) AS n FROM \`PageHit\` WHERE \`day\` >= ? AND \`path\` LIKE '/feed/%' GROUP BY label ORDER BY ${order} LIMIT ${limit}`,
      since,
    );
  const [byFeed, byClient, byCountry, perDay] = await Promise.all([
    group("REPLACE(`path`, '/feed/', '')", 12),
    group("`source`", 8),
    group("`country`", 10),
    group("DATE_FORMAT(`day`, '%Y-%m-%d')", days, "label DESC"),
  ]);
  const feedRows = toRows(byFeed);
  return {
    days,
    total: feedRows.reduce((s, r) => s + r.count, 0),
    byFeed: feedRows,
    byClient: toRows(byClient),
    byCountry: toRows(byCountry),
    perDay: toRows(perDay),
  };
}

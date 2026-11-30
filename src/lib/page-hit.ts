/**
 * Cookieless visit counter. Stores only aggregate counts per day, page, language, source class and country:
 * no IP address, no user agent, no visitor id, no fingerprint. Known bots are dropped, not stored.
 */
import { routing } from "@/i18n/routing";
import { AGGREGATORS, type Aggregator } from "@/lib/aggregator-feed";

export type SourceClass = "ai" | "organic" | "social" | "email" | "referral" | "direct" | "share";
/** A source class, or "share:<network>" for a visit from one of the site's own share buttons (fits the 16-character column). */
export type HitSource = SourceClass | `share:${ShareNetwork}` | "aggregator" | `agg:${Aggregator}`;

/** Networks of the share buttons (components/share-buttons.tsx sets utm_source to one of these and utm_medium=share). */
export const SHARE_NETWORKS = ["whatsapp", "linkedin", "x", "facebook", "telegram", "copy"] as const;
export type ShareNetwork = (typeof SHARE_NETWORKS)[number];

const AI_HOSTS = ["chatgpt.com", "chat.openai.com", "openai.com", "perplexity.ai", "gemini.google.com", "claude.ai", "copilot.microsoft.com", "you.com", "phind.com", "poe.com", "meta.ai", "grok.com"];
const SEARCH = ["google.", "bing.com", "duckduckgo.com", "ecosia.org", "yahoo.", "baidu.com", "yandex.", "brave.com", "startpage.com", "qwant.com", "search.naver.com"];
const SOCIAL = ["facebook.com", "instagram.com", "t.co", "twitter.com", "x.com", "linkedin.com", "lnkd.in", "reddit.com", "tiktok.com", "youtube.com", "pinterest.", "t.me", "telegram.", "whatsapp.com", "wa.me", "threads.net", "bsky.app", "quora.com"];
const MAIL = ["mail.google.com", "outlook.live.com", "outlook.office.com", "mail.yahoo.com", "mail.", "webmail"];

/** One source class from the referrer host of the landing, its utm_medium and utm_source (never stored raw). */
export function classifySource(refHost: string | null | undefined, utmMedium: string | null | undefined, ownHost: string, utmSource?: string | null): HitSource {
  const medium = (utmMedium ?? "").toLowerCase();
  if (medium === "email" || medium === "newsletter") return "email";
  if (medium === "aggregator") {
    const agg = (utmSource ?? "").toLowerCase();
    return (AGGREGATORS as readonly string[]).includes(agg) ? `agg:${agg as Aggregator}` : "aggregator";
  }
  if (medium === "share") {
    const net = (utmSource ?? "").toLowerCase();
    return (SHARE_NETWORKS as readonly string[]).includes(net) ? `share:${net as ShareNetwork}` : "share";
  }
  if (medium === "social") return "social";
  const host = (refHost ?? "").toLowerCase().replace(/^www\./, "");
  if (!host || host === ownHost.toLowerCase().replace(/^www\./, "") || host.endsWith(`.${ownHost}`)) return "direct";
  const has = (list: string[]) => list.some((h) => (h.endsWith(".") || h.startsWith("mail.") ? host.includes(h) : host === h || host.endsWith(`.${h}`)));
  if (has(AI_HOSTS)) return "ai";
  if (has(SEARCH)) return "organic";
  if (has(SOCIAL)) return "social";
  if (has(MAIL)) return "email";
  return "referral";
}

const slugPart = (v: string | null | undefined, max: number) =>
  (v ?? "").toLowerCase().replace(/[^a-z0-9_-]+/g, "-").replace(/^-+|-+$/g, "").slice(0, max);

/**
 * Path of the extra counter row for a landing that carries utm_campaign: "event/utm/<source>/<campaign>/<content>".
 * Lets the admin count each tagged link (e.g. newsletter app-cta vs all-jobs). Null without a campaign.
 */
export function campaignEventPath(utm: { source?: string | null; campaign?: string | null; content?: string | null }): string | null {
  const campaign = slugPart(utm.campaign, 60);
  if (!campaign) return null;
  return `event/utm/${slugPart(utm.source, 40) || "-"}/${campaign}/${slugPart(utm.content, 60) || "-"}`;
}

/** Sections whose paths carry a secret token or are private: never counted. */
const DENY = /^\/(admin|api|go|alerts|unsubscribe|stop|done|_next|feed|og)(\/|$)/;

/** Splits "/pt/jobs/x" into locale + path, rejects private or malformed paths. */
export function normalizePath(raw: string): { locale: string; path: string } | null {
  if (typeof raw !== "string" || raw.length > 300) return null;
  let p = raw.split("?")[0].split("#")[0];
  if (!p.startsWith("/")) return null;
  let locale = routing.defaultLocale as string;
  const first = p.split("/")[1];
  if ((routing.locales as readonly string[]).includes(first)) {
    locale = first;
    p = p.slice(first.length + 1) || "/";
  }
  p = p.toLowerCase().replace(/\/+$/, "") || "/";
  if (DENY.test(p)) return null;
  if (!/^[a-z0-9/_\-.%]*$/.test(p)) return null;
  if (p.split("/").length > 7) return null;
  return { locale, path: p.slice(0, 191) };
}

const BOT = /bot|crawl|spider|slurp|bingpreview|facebookexternalhit|headless|lighthouse|pagespeed|gtmetrix|python-requests|curl\/|wget|httpclient|node-fetch|axios|go-http|scrapy|monitor|uptime|preview|archiver|ahrefs|semrush|mj12|dataforseo|petalbot|bytespider|gptbot|claudebot|perplexity|ccbot/i;

export const isBot = (ua: string | null) => !ua || BOT.test(ua);

const COUNTRY_HEADERS = ["cf-ipcountry", "x-vercel-ip-country", "x-country-code", "x-geo-country", "cloudfront-viewer-country", "x-hcdn-country", "x-appengine-country"];

/** Country code from a CDN/host header only; "XX" when the host does not provide one. */
export function countryFromHeaders(h: Headers): string {
  for (const name of COUNTRY_HEADERS) {
    const v = h.get(name)?.trim().toUpperCase();
    if (v && /^[A-Z]{2}$/.test(v) && v !== "XX" && v !== "T1") return v;
  }
  return "XX";
}

export type HitSummary = {
  days: number;
  total: number;
  today: number;
  bySource: { label: string; count: number }[];
  byCountry: { label: string; count: number }[];
  byLocale: { label: string; count: number }[];
  topPages: { label: string; count: number }[];
  /** Tagged landings (utm_campaign), as "source / campaign / content". */
  byCampaign: { label: string; count: number }[];
  /** AI line: visits referred by an AI assistant (ChatGPT, Perplexity, Gemini, Claude...) and browser requests to the
   * Markdown job pages and llms files (people opening what an assistant linked). */
  ai: { visits: number; browserFeed: number };
};

const AI_FEEDS = ["/feed/jobs-md", "/feed/llms.txt", "/feed/llms-full.txt"];

type Row = { label: string; n: bigint | number };
const toRows = (rows: Row[]) => rows.map((r) => ({ label: r.label, count: Number(r.n) }));

/** Aggregates from the anonymous counter for the last `days` days (admin only). */
export async function summarizeHits(days = 7): Promise<HitSummary> {
  const { prisma } = await import("@/lib/prisma");
  const since = new Date(Date.now() - (days - 1) * 86_400_000).toISOString().slice(0, 10);
  const group = (col: string, limit = 10) =>
    prisma.$queryRawUnsafe<Row[]>(
      `SELECT \`${col}\` AS label, SUM(\`count\`) AS n FROM \`PageHit\` WHERE \`day\` >= ? AND \`path\` NOT LIKE '/feed/%' AND \`path\` NOT LIKE 'event/%' GROUP BY \`${col}\` ORDER BY n DESC LIMIT ${limit}`,
      since,
    );
  const [bySource, byCountry, byLocale, topPages, totals, byCampaign, aiFeed] = await Promise.all([
    group("source", 16),
    group("country"),
    group("locale"),
    group("path", 12),
    prisma.$queryRawUnsafe<{ total: bigint | number | null; today: bigint | number | null }[]>(
      "SELECT SUM(`count`) AS total, SUM(CASE WHEN `day` = CURDATE() THEN `count` ELSE 0 END) AS today FROM `PageHit` WHERE `day` >= ? AND `path` NOT LIKE '/feed/%' AND `path` NOT LIKE 'event/%'",
      since,
    ),
    prisma.$queryRawUnsafe<Row[]>(
      "SELECT REPLACE(SUBSTRING(`path`, 11), '/', ' / ') AS label, SUM(`count`) AS n FROM `PageHit` WHERE `day` >= ? AND `path` LIKE 'event/utm/%' GROUP BY label ORDER BY n DESC LIMIT 20",
      since,
    ),
    prisma.$queryRawUnsafe<{ n: bigint | number | null }[]>(
      `SELECT SUM(\`count\`) AS n FROM \`PageHit\` WHERE \`day\` >= ? AND \`source\` = 'browser' AND \`path\` IN (${AI_FEEDS.map(() => "?").join(", ")})`,
      since,
      ...AI_FEEDS,
    ),
  ]);
  return {
    days,
    total: Number(totals[0]?.total ?? 0),
    today: Number(totals[0]?.today ?? 0),
    bySource: toRows(bySource),
    byCountry: toRows(byCountry),
    byLocale: toRows(byLocale),
    topPages: toRows(topPages),
    byCampaign: toRows(byCampaign),
    ai: { visits: toRows(bySource).find((r) => r.label === "ai")?.count ?? 0, browserFeed: Number(aiFeed[0]?.n ?? 0) },
  };
}

/** Keeps the 24-month retention promised in the privacy policy. */
export async function purgeOldHits(): Promise<number> {
  const { prisma } = await import("@/lib/prisma");
  return prisma.$executeRawUnsafe("DELETE FROM `PageHit` WHERE `day` < DATE_SUB(CURDATE(), INTERVAL 24 MONTH)");
}

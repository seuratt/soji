/**
 * Landing-page type of a browser session (SEO-01): which kind of page people arrive on, so the admin can see which page types
 * lead to applications, referral clicks and sign-ups. Pure functions only (used by the client beacon and by the server).
 *
 * The cookie `sj_land` holds "<type>.<source>" and nothing else: no identifier, no path, no time. It is a session cookie
 * (deleted when the browser closes) and is only read to add 1 to a daily aggregate (LandingConversion).
 */
import { ALL_LOCALES } from "@/i18n/config";

export const LANDING_COOKIE = "sj_land";

export const LANDING_TYPES = [
  "job-ai", "job-tech", "job-world", "hub", "article", "platform", "compare", "tool", "glossary", "home", "list-ai", "list-tech", "list-world", "other",
] as const;
export type LandingType = (typeof LANDING_TYPES)[number];

export const LANDING_SOURCES = ["organic", "other"] as const;
export type LandingSource = (typeof LANDING_SOURCES)[number];

/** Conversion events counted per landing type. */
export const LANDING_EVENTS = ["apply_ai", "referral_ai", "apply_tech", "apply_world", "pro_signup", "app_signup"] as const;
export type LandingEvent = (typeof LANDING_EVENTS)[number];

/** Path without its locale prefix, query or trailing slash, lower-cased ("/pt/jobs/x/?a=1" → "/jobs/x"). */
function bare(raw: string): string {
  let p = (raw.split(/[?#]/)[0] || "/").toLowerCase();
  const first = p.split("/")[1];
  if ((ALL_LOCALES as readonly string[]).includes(first)) p = p.slice(first.length + 1) || "/";
  return p.replace(/\/+$/, "") || "/";
}

/** Order matters: the specific sections come before the catch-all AI job page (/jobs/{slug}). */
const RULES: [RegExp, LandingType][] = [
  [/^\/$/, "home"],
  [/^\/jobs(\/page\/\d+|\/search|\/new)?$/, "list-ai"],
  [/^\/jobs\/tech-startups$/, "list-tech"],
  // Hubs inside the Tech and Worldwide sections (city and visa hubs) come before their role pages.
  [/^\/jobs\/tech-startups\/city\/[^/]+$/, "hub"],
  [/^\/jobs\/worldwide\/visa-sponsorship(\/[^/]+)?$/, "hub"],
  // Worldwide country and city hubs and their A–Z pages (geo-hub-paths.ts).
  [/^\/jobs\/worldwide\/(country|city)\/[^/]+$/, "hub"],
  [/^\/jobs\/worldwide\/(countries|cities)$/, "hub"],
  [/^\/jobs\/tech-startups\/[^/]+$/, "job-tech"],
  [/^\/jobs\/worldwide$/, "list-world"],
  [/^\/jobs\/worldwide\/[^/]+$/, "job-world"],
  [/^\/jobs\/(category|role|company|country|language|pay)(\/|$)/, "hub"],
  [/^\/jobs\/[^/]+(\/apply)?$/, "job-ai"],
  [/^\/compare(\/|$)/, "compare"],
  [/^\/blog\/[^/]*-vs-[^/]*$/, "compare"],
  [/^\/blog\/(?!category\/)[^/]+$/, "article"],
  [/^\/platforms(\/|$)/, "platform"],
  // Pay data pages count with the Pay Index; "can I apply" lives under /tools (QA D5a F5-9).
  [/^\/(tools|freelance-calculator|pay-index|cv-review|pay|reports)(\/|$)/, "tool"],
  [/^\/glossary(\/|$)/, "glossary"],
];

/** The landing type of a page path (any of the 7 locale prefixes). */
export function landingTypeOf(path: string): LandingType {
  const p = bare(path);
  for (const [re, type] of RULES) if (re.test(p)) return type;
  return "other";
}

/**
 * "organic" only for a search engine's own search host (www stripped): google.<tld>, bing.com, duckduckgo.com, … Subdomains such
 * as gemini.google.com (an AI assistant, "ai" in the visit counter), news.google.com, mail.google.com or copilot.bing.com are not
 * web search, so they are "other".
 */
const SEARCH_HOST = /^(?:google\.(?:com|[a-z]{2}|com?\.[a-z]{2})|bing\.com|duckduckgo\.com|html\.duckduckgo\.com|ecosia\.org|search\.yahoo\.com|[a-z]{2}\.search\.yahoo\.com|yandex\.(?:ru|com)|search\.brave\.com|startpage\.com|qwant\.com|baidu\.com)$/;

export function landingSourceOf(refHost: string | null | undefined): LandingSource {
  const host = (refHost ?? "").toLowerCase().replace(/^www\./, "");
  return host && SEARCH_HOST.test(host) ? "organic" : "other";
}

/** Cookie value for a landing ("hub.organic"). */
export const landingCookieValue = (path: string, refHost: string | null | undefined) => `${landingTypeOf(path)}.${landingSourceOf(refHost)}`;

/** Reads a cookie value back; anything not exactly "<known type>.<known source>" is ignored (the cookie is client-written). */
export function parseLandingCookie(raw: string | null | undefined): { type: LandingType; source: LandingSource } | null {
  const m = /^([a-z-]{3,12})\.([a-z]{5,7})$/.exec(raw ?? "");
  if (!m) return null;
  const type = m[1] as LandingType;
  const source = m[2] as LandingSource;
  return LANDING_TYPES.includes(type) && LANDING_SOURCES.includes(source) ? { type, source } : null;
}

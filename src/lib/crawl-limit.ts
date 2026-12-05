import { createRateLimiter, clientKey } from "@/lib/rate-limit";

/**
 * Speed limit for filtered Worldwide and Tech lists (2026-12-05). Each filter mix can scan millions of rows of the world store.
 * robots.txt already disallows these URLs for every crawler, but scrapers (mostly UK and US addresses) kept walking them and
 * slowed the store until the site stopped answering. People filter a handful of times a minute; a caller that asks for more
 * than FILTER_LIMIT filtered pages in a minute gets 429 with Retry-After. Plain lists, ?page=N and job pages are never limited,
 * and search engines and AI assistants that respect robots.txt never request these URLs.
 */
export const FILTER_LIMIT = 20;
export const FILTER_WINDOW_MS = 60_000;
export const FILTER_KEYS = ["q", "loc", "mode", "country", "area", "region", "visa", "salary", "days"] as const;
const LIST = /^(?:\/(?:pt|es|fr|de|it|hi))?\/jobs\/(?:worldwide|tech-startups)\/?$/;

/** True for a filtered or searched Worldwide/Tech list: the URLs robots.txt disallows. */
export function isFilteredWorldList(pathname: string, search: URLSearchParams): boolean {
  if (!LIST.test(pathname)) return false;
  return FILTER_KEYS.some((k) => (search.get(k) ?? "").trim() !== "");
}

export function createFilterLimiter(now?: () => number) {
  const limiter = createRateLimiter({ limit: FILTER_LIMIT, windowMs: FILTER_WINDOW_MS, maxKeys: 20_000, now });
  return {
    /** Null when the request may go on, else the seconds to put in Retry-After. */
    check(pathname: string, search: URLSearchParams, headers: Headers): number | null {
      if (!isFilteredWorldList(pathname, search)) return null;
      const r = limiter.check(clientKey(headers));
      return r.ok ? null : r.retryAfterSec;
    },
  };
}

export const filterLimiter = createFilterLimiter();

export const tooManyFiltersPage = (retryAfterSec: number) =>
  `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="robots" content="noindex"><title>Slow down</title></head>` +
  `<body style="font-family:system-ui;max-width:32rem;margin:4rem auto;padding:0 1rem"><h1>Too many searches</h1>` +
  `<p>You changed the filters many times in a minute. Try again in ${retryAfterSec} seconds.</p>` +
  `<p>Mudaste os filtros muitas vezes num minuto. Tenta de novo daqui a ${retryAfterSec} segundos.</p></body></html>`;

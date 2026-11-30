export const USER_AGENT = "SOJI-JobFeed/1.0 (+https://hiring.sojistudio.com; contact info@sojistudio.com)";

export type FetchLike = typeof fetch;

export type HttpOptions = {
  fetchImpl?: FetchLike;
  timeoutMs?: number;
  redirect?: RequestRedirect;
};

export type HttpResult = { status: number; url: string; location: string | null; text: string };

export class HttpTimeoutError extends Error {
  constructor(url: string) {
    super(`timeout: ${url}`);
    this.name = "HttpTimeoutError";
  }
}

let minGapMs = 1000;
/** Tests set the gap to 0; production keeps one request per second per host. */
export function configureHttp(o: { minGapMs?: number }) {
  if (o.minGapMs !== undefined) minGapMs = o.minGapMs;
}

const nextSlot = new Map<string, number>();
const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

/** Reserves the next start time for a host, so parallel callers queue instead of bursting. */
async function waitTurn(host: string) {
  const now = Date.now();
  const at = Math.max(now, nextSlot.get(host) ?? 0);
  nextSlot.set(host, at + minGapMs);
  if (at > now) await sleep(at - now);
}

const isAbort = (e: unknown) => e instanceof Error && (e.name === "AbortError" || e.name === "TimeoutError");

/** One polite GET: user agent, per-host throttle, timeout that also covers reading the body. */
export async function fetchText(url: string, o: HttpOptions = {}): Promise<HttpResult> {
  await waitTurn(new URL(url).host);
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), o.timeoutMs ?? 10_000);
  try {
    const res = await (o.fetchImpl ?? fetch)(url, {
      headers: { "User-Agent": USER_AGENT, Accept: "application/json, text/html, application/xml;q=0.9, */*;q=0.5" },
      redirect: o.redirect ?? "follow",
      signal: ctl.signal,
    });
    const text = await res.text();
    return { status: res.status, url: res.url || url, location: res.headers.get("location"), text };
  } catch (e) {
    if (isAbort(e)) throw new HttpTimeoutError(url);
    throw e;
  } finally {
    clearTimeout(timer);
  }
}

/** One polite JSON request of any method (Workday lists are POST): same user agent, per-host throttle and timeout as fetchText. */
export async function fetchJson(url: string, init: { method?: "GET" | "POST"; body?: unknown } = {}, o: HttpOptions = {}): Promise<{ status: number; json: unknown }> {
  await waitTurn(new URL(url).host);
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), o.timeoutMs ?? 20_000);
  try {
    const res = await (o.fetchImpl ?? fetch)(url, {
      method: init.method ?? "GET",
      headers: { "User-Agent": USER_AGENT, Accept: "application/json", ...(init.body !== undefined && { "Content-Type": "application/json" }) },
      body: init.body !== undefined ? JSON.stringify(init.body) : undefined,
      redirect: "follow",
      signal: ctl.signal,
    });
    const text = await res.text();
    let json: unknown = null;
    try { json = text ? (JSON.parse(text) as unknown) : null; } catch { json = null; }
    return { status: res.status, json };
  } catch (e) {
    if (isAbort(e)) throw new HttpTimeoutError(url);
    throw e;
  } finally {
    clearTimeout(timer);
  }
}

const cache = new Map<string, { at: number; value: Promise<unknown> }>();
export function clearFeedCache() {
  cache.clear();
}

/** JSON GET with an in-memory cache: sources ask us not to poll often (Remotive: 4 a day, Jobicy: hourly). */
export function cachedJson(url: string, ttlMs: number, o: HttpOptions = {}): Promise<unknown> {
  const hit = cache.get(url);
  if (hit && Date.now() - hit.at < ttlMs) return hit.value;
  const value = (async () => {
    const res = await fetchText(url, o);
    if (res.status !== 200) throw new Error(`HTTP ${res.status} for ${url}`);
    return JSON.parse(res.text) as unknown;
  })();
  cache.set(url, { at: Date.now(), value });
  value.catch(() => cache.delete(url));
  return value;
}

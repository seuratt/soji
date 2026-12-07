import { createRateLimiter } from "@/lib/rate-limit";
import { CITIES } from "@/lib/tech-jobs/city-list";
import { regionOfCountry } from "@/lib/tech-jobs/classify";

/**
 * Bot gate for filtered Worldwide/Tech lists (incident 2026-12-07). A scraper spread over thousands of residential proxy
 * addresses (fake Chrome user agents, a few requests per address) walked random filter mixes such as
 * `?country=DK&loc=Tokyo&mode=remote&region=WW`: 1.2M requests in a day, each one a read of the world store. The per-address
 * speed limit (crawl-limit.ts) cannot see it, so three rules sit in front of the page, all decided in the proxy with no
 * database read:
 *
 * 1. Visitor mark: a filtered list is rendered only for a request that carries the `soji_v` cookie. Every list page sets it
 *    from the browser (VisitorMark), and a request without it gets a tiny page whose script sets it and reloads. People
 *    notice nothing (or one reload a day); a client that does not run JavaScript never reaches the database.
 * 2. Impossible mixes (a city in another country, a country outside the chosen region) go to the plain list.
 * 3. Global ceiling: at most GLOBAL_FILTER_LIMIT filtered pages a minute for the whole site; above it a short "busy" page
 *    answers at once, so the home page, job pages and plain lists keep working whatever happens to the filters.
 */
export const VISITOR_COOKIE = "soji_v";
export const GLOBAL_FILTER_LIMIT = 300;
const DAY_MS = 86_400_000;

const secret = () => process.env.VISITOR_GATE_SECRET || process.env.CRON_SECRET || process.env.AUTH_SECRET || "soji-visitor-gate";

const b64url = (buf: ArrayBuffer) =>
  btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");

let keyCache: { s: string; key: Promise<CryptoKey> } | null = null;
function hmacKey(): Promise<CryptoKey> {
  const s = secret();
  if (!keyCache || keyCache.s !== s) {
    keyCache = { s, key: crypto.subtle.importKey("raw", new TextEncoder().encode(s), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]) };
  }
  return keyCache.key;
}

/** The mark for one day (days since 1970, UTC). The same for every visitor: it proves the browser ran our script today. */
export async function visitorToken(day = Math.floor(Date.now() / DAY_MS)): Promise<string> {
  const sig = await crypto.subtle.sign("HMAC", await hmacKey(), new TextEncoder().encode(`v1:${day}`));
  return b64url(sig).slice(0, 22);
}

/** True for today's or yesterday's mark, so a mark set just before midnight UTC keeps working. */
export async function validVisitorToken(value: string | undefined, now = Date.now()): Promise<boolean> {
  if (!value || value.length !== 22) return false;
  const day = Math.floor(now / DAY_MS);
  return value === (await visitorToken(day)) || value === (await visitorToken(day - 1));
}

const PLACE_RE = new Map(CITIES.map((c) => [c.slug, new RegExp(`(^|[^\\p{L}])(${c.match.map((m) => m.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|")})($|[^\\p{L}])`, "iu")]));

/**
 * True when the filters cannot match a role: the place is a known hub city of another country than the one chosen, or the
 * chosen region does not contain the chosen country. Unknown places and countries are never called impossible.
 */
export function impossibleFilters(search: URLSearchParams): boolean {
  const country = (search.get("country") ?? "").trim().toUpperCase();
  if (!/^[A-Z]{2}$/.test(country)) return false;
  const region = (search.get("region") ?? "").trim().toUpperCase();
  if (region && region !== "WW") {
    const own = regionOfCountry(country);
    if (own && own !== region) return true;
  }
  const loc = (search.get("loc") ?? "").trim();
  if (loc) {
    const cities = CITIES.filter((c) => PLACE_RE.get(c.slug)!.test(loc) && !(c.not && c.not.test(loc)));
    if (cities.length > 0 && !cities.some((c) => c.country === country)) return true;
  }
  return false;
}

export function createGlobalFilterLimiter(now?: () => number) {
  const limiter = createRateLimiter({ limit: GLOBAL_FILTER_LIMIT, windowMs: 60_000, maxKeys: 4, now });
  /** Null while the site is under the ceiling, else the seconds to put in Retry-After. */
  return { check: (): number | null => { const r = limiter.check("all"); return r.ok ? null : Math.min(r.retryAfterSec, 30); } };
}

export const globalFilterLimiter = createGlobalFilterLimiter();

/**
 * Page for a filtered list requested without the mark. Its script sets the mark and reloads the same address; without
 * JavaScript it offers the plain list. The mark is assembled in the script, not written out whole, so a scraper reading the
 * HTML for a cookie value does not find one.
 */
export function visitorCheckPage(token: string, plainHref: string): string {
  const rev = token.split("").reverse().join("");
  const safeHref = plainHref.replace(/[^\w\-/.]/g, "");
  return `<!doctype html><html><head><meta charset="utf-8"><meta name="robots" content="noindex"><meta name="viewport" content="width=device-width,initial-scale=1"><title>SOJI</title></head>` +
    `<body style="font-family:system-ui;max-width:32rem;margin:4rem auto;padding:0 1rem;color:#444">` +
    `<p>Loading jobs… / A carregar vagas… / Cargando empleos…</p>` +
    `<noscript><p>Your browser blocked JavaScript. <a href="${safeHref}">See all jobs</a>.</p></noscript>` +
    `<script>(function(){var t=${JSON.stringify(rev)}.split("").reverse().join("");document.cookie="${VISITOR_COOKIE}="+t+";path=/;max-age=172800;samesite=lax"+(location.protocol==="https:"?";secure":"");location.replace(location.href);})();</script>` +
    `</body></html>`;
}

export const filtersBusyPage = (retryAfterSec: number, plainHref: string) =>
  `<!doctype html><html><head><meta charset="utf-8"><meta name="robots" content="noindex"><meta name="viewport" content="width=device-width,initial-scale=1"><title>SOJI</title></head>` +
  `<body style="font-family:system-ui;max-width:32rem;margin:4rem auto;padding:0 1rem"><h1>Filters are busy</h1>` +
  `<p>Too many searches right now. Try again in ${retryAfterSec} seconds, or <a href="${plainHref.replace(/[^\w\-/.]/g, "")}">see all jobs</a>.</p>` +
  `<p>Muitas pesquisas neste momento. Tenta de novo daqui a ${retryAfterSec} segundos.</p></body></html>`;

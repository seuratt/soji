import { LIVE_LOCALES } from "@/i18n/config";
import { SITE_URL } from "@/lib/site";
import { localizedUrl } from "@/lib/seo";

/**
 * IndexNow tells Bing (and the engines that share it) about new/changed URLs within seconds.
 * The key is public by design: it must be served at KEY_LOCATION (see src/app/indexnow-key.txt/route.ts).
 */
export const INDEXNOW_KEY = process.env.INDEXNOW_KEY || "3919a8960aef1dab74348e5213e27e05";
const KEY_LOCATION = `${SITE_URL}/indexnow-key.txt`;

/** Every locale URL (or only `locales`) for the given site paths (e.g. "jobs/some-slug", "blog/some-post", "jobs/new"). */
export function indexNowUrls(paths: string[], locales: readonly string[] = LIVE_LOCALES) {
  return paths.flatMap((p) => locales.map((l) => localizedUrl(l, p)));
}

/** The live site's database names start with this Hostinger account prefix; local and rehearsal databases never do. */
const LIVE_DB_PREFIX = "u226701972_";

/**
 * Pings run only on the live host: a production build AND the production site database. A local standalone smoke test
 * (NODE_ENV=production against a rehearsal DB) must never tell IndexNow about production URLs (QA D1 F-8).
 */
export function isLiveHost(env: { NODE_ENV?: string; DATABASE_URL?: string } = process.env): boolean {
  if (env.NODE_ENV !== "production") return false;
  try {
    return decodeURIComponent(new URL(env.DATABASE_URL ?? "").pathname.replace(/^\//, "")).startsWith(LIVE_DB_PREFIX);
  } catch {
    return false;
  }
}

/**
 * Fire-and-forget: never throws and never blocks the API response. Live host only (isLiveHost), so every caller (deploy waves,
 * job/article publish, the pay-report and early-access crons) is gated in one place.
 */
export async function notifyIndexNow(paths: string[], locales?: readonly string[]) {
  if (!isLiveHost() || paths.length === 0) return;
  try {
    const urlList = indexNowUrls(paths, locales).slice(0, 10000);
    const res = await fetch("https://api.indexnow.org/indexnow", {
      method: "POST",
      headers: { "content-type": "application/json; charset=utf-8" },
      body: JSON.stringify({
        host: new URL(SITE_URL).host,
        key: INDEXNOW_KEY,
        keyLocation: KEY_LOCATION,
        urlList,
      }),
      signal: AbortSignal.timeout(8000),
    });
    if (!res.ok && res.status !== 202) console.error("IndexNow responded", res.status);
  } catch (err) {
    console.error("IndexNow failed:", err);
  }
}

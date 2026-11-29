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

/** Fire-and-forget: never throws and never blocks the API response. Production only. */
export async function notifyIndexNow(paths: string[], locales?: readonly string[]) {
  if (process.env.NODE_ENV !== "production" || paths.length === 0) return;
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

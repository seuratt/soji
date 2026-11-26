import { cache } from "react";
import { headers } from "next/headers";
import { permanentRedirect } from "next/navigation";
import { getAppSettings } from "./settings";
import { getLearner } from "@/lib/academy/session";
import { uiQueryFromPath, uiVersion, type UiVersion } from "./ui-version";
import { readyOverride } from "./v2-screens";
import { toSearchParams, v2RedirectTarget, type SearchInput, type V2RedirectRoute } from "./v2-redirects";

/**
 * The UI version of the current request, for server pages (the root layout decides the same way, APP-500).
 * Cached per request.
 */
export const currentUiVersion = cache(async (): Promise<UiVersion> => {
  const settings = await getAppSettings();
  const account = settings.uiV2 === "preview" ? await getLearner().catch(() => null) : null;
  return uiVersion(settings, account, { query: uiQueryFromPath((await headers()).get("x-app-path")) });
});

/**
 * Call at the top of an old route's page (APP-512): sends v2 accounts to the route's new home with a 308 once that
 * destination's v2 screen is live (`V2_SCREENS`). v1 accounts, and v2 accounts before then, see the page as it is.
 */
export async function v2Redirect(route: V2RedirectRoute, locale: string, searchParams?: Promise<SearchInput> | SearchInput) {
  const search = toSearchParams(await searchParams);
  const target = v2RedirectTarget(route, { locale, ui: await currentUiVersion(), search, ready: readyOverride(search) });
  if (target) permanentRedirect(target);
}

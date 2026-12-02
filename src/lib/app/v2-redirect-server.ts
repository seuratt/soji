import { permanentRedirect } from "next/navigation";
import { toSearchParams, v2RedirectTarget, type SearchInput, type V2RedirectRoute } from "./v2-redirects";

/**
 * Call at the top of an old route's page (APP-512): sends everyone to the route's new home inside a destination with a
 * 308 (PLANO_REDESIGN_UX_UI.md §5.2), keeping every query parameter. Since APP-539 v2 is the only App UI.
 */
export async function v2Redirect(route: V2RedirectRoute, locale: string, searchParams?: Promise<SearchInput> | SearchInput) {
  permanentRedirect(v2RedirectTarget(route, { locale, search: toSearchParams(await searchParams) }));
}

import { notFound, redirect } from "next/navigation";
import { headers } from "next/headers";
import { carryUtm } from "@/lib/utm-carry";
import { localizedPath } from "@/lib/seo";
import { getAppSettings } from "./settings";
import { isAdminSession } from "@/lib/academy/gate";

/** The app ships switched off: until `app_enabled` is "true" only a signed-in admin can open it (to test the flow). */
export async function appVisible(): Promise<boolean> {
  if ((await getAppSettings()).enabled) return true;
  return isAdminSession();
}

/**
 * Call at the top of the app layout and of every app route handler. With `locale` (pages), a closed app sends people to the
 * public SOJI Pro page instead of a 404 (spec SOJI Pro promo §1); route handlers keep the 404.
 */
export async function requireApp(locale?: string) {
  if (await appVisible()) return;
  // Tagged links (newsletter "app-cta") keep their utm_* on /pro so the visit counter still sees them.
  if (locale) redirect(carryUtm(localizedPath(locale, "pro"), (await headers()).get("x-app-path")));
  notFound();
}

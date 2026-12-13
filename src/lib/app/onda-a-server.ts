import "server-only";
import { headers } from "next/headers";
import { getAppSettings } from "./settings";
import { ondaAOn, ondaQueryFromPath } from "./onda-a";

/** Onda A for this request's account (switch + preview list; `?onda=on|off` in development only). */
export async function ondaAFor(account: { email?: string | null } | null): Promise<boolean> {
  if (!account) return false;
  const [settings, h] = await Promise.all([getAppSettings(), headers().catch(() => null)]);
  return ondaAOn(settings, account, { query: ondaQueryFromPath(h?.get("x-app-path")) });
}

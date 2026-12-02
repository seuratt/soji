import type { AppSettings } from "../settings";

/**
 * APP-554 · who sees the gamification. The global switch `gamification` (off by default) works like `app_v2`: off →
 * nobody (the App looks exactly as before), preview → only the e-mails in `gamification_preview`, on → everyone. It only
 * ever shows in the v2 UI, and the person can hide all of it in Definições ("Mostrar progresso e metas").
 * In development only, `?game=on|off` overrides the switch for one request (screenshot harness and QA), like `?ui=`.
 */
export function gamificationOn(
  settings: Pick<AppSettings, "gamification" | "gamificationPreview">,
  account: { email?: string | null } | null,
  opts: { query?: string | null; env?: string } = {},
): boolean {
  const env = opts.env ?? process.env.NODE_ENV;
  if (env === "development" && (opts.query === "on" || opts.query === "off")) return opts.query === "on";
  if (settings.gamification === "on") return true;
  if (settings.gamification === "preview") {
    const email = account?.email?.trim().toLowerCase();
    return !!email && settings.gamificationPreview.includes(email);
  }
  return false;
}

/** The `game` parameter from the requested path (`x-app-path`: path + query). */
export function gameQueryFromPath(path: string | null | undefined): string | null {
  if (!path) return null;
  const i = path.indexOf("?");
  return i < 0 ? null : new URLSearchParams(path.slice(i + 1)).get("game");
}

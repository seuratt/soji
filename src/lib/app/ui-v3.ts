import type { AppSettings } from "./settings";

/**
 * App v3 (Pedro, 2026-12-13): whether this person sees the v3 layer. "on" → everyone, "preview" → only the e-mails in
 * `app_v3_preview`, "off" → nobody. Pure, so the root layout and the shell decide the same way.
 */
export function appV3For(settings: Pick<AppSettings, "uiV3" | "uiV3Preview">, email: string | null | undefined): boolean {
  if (settings.uiV3 === "on") return true;
  if (settings.uiV3 !== "preview" || !email) return false;
  return settings.uiV3Preview.includes(email.trim().toLowerCase());
}

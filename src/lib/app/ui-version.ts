import type { AppSettings } from "./settings";

/**
 * Which App UI an account sees (PLANO_REDESIGN_UX_UI.md §3, APP-500). Called once per request in the App root layout.
 * `query` is the `ui` URL parameter; it only counts in development (screenshot harness and QA), never in production.
 */
export type UiVersion = "v1" | "v2";

export function uiVersion(
  settings: Pick<AppSettings, "uiV2" | "uiV2Preview">,
  account: { email?: string | null } | null,
  opts: { query?: string | null; env?: string } = {},
): UiVersion {
  const env = opts.env ?? process.env.NODE_ENV;
  if (env === "development" && (opts.query === "v1" || opts.query === "v2")) return opts.query;
  if (settings.uiV2 === "on") return "v2";
  if (settings.uiV2 === "preview") {
    const email = account?.email?.trim().toLowerCase();
    return email && settings.uiV2Preview.includes(email) ? "v2" : "v1";
  }
  return "v1";
}

/** The `ui` parameter from the requested path the proxy passes as `x-app-path` (path + query). */
export function uiQueryFromPath(path: string | null | undefined): string | null {
  if (!path) return null;
  const i = path.indexOf("?");
  return i < 0 ? null : new URLSearchParams(path.slice(i + 1)).get("ui");
}

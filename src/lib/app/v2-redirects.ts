import type { DestinationKey } from "@/components/app/v2/shell/nav-config";
import { appPath } from "./copy";

/**
 * Old App routes that moved inside a destination (PLANO_REDESIGN_UX_UI.md §5.2, APP-512). Since APP-539 (v1 removed)
 * they redirect for everybody. `/matches` and `/prepare` already redirect since 25/11 and are not part of this table.
 */
export type V2RedirectRoute = "platforms" | "work" | "cv" | "cv-check";

type Rule = { screen: DestinationKey; to: string; set?: Record<string, string>; hash?: string };

export const V2_REDIRECTS: Readonly<Record<V2RedirectRoute, Rule>> = {
  platforms: { screen: "money", to: "/finance", set: { tab: "platforms" } },
  work: { screen: "money", to: "/finance", set: { tab: "platforms" } },
  cv: { screen: "profile", to: "/profile", hash: "cvs" },
  "cv-check": { screen: "profile", to: "/profile", set: { check: "1" } },
};

export type SearchInput = string | URLSearchParams | Record<string, string | string[] | undefined> | null | undefined;

/** Normalises Next `searchParams` (or a query string) to URLSearchParams, keeping repeated keys. */
export function toSearchParams(search: SearchInput): URLSearchParams {
  if (search == null) return new URLSearchParams();
  if (typeof search === "string") return new URLSearchParams(search.startsWith("?") ? search.slice(1) : search);
  if (search instanceof URLSearchParams) return new URLSearchParams(search);
  const out = new URLSearchParams();
  for (const [k, v] of Object.entries(search)) {
    if (v == null) continue;
    for (const one of Array.isArray(v) ? v : [v]) out.append(k, one);
  }
  return out;
}

/**
 * Where an old route goes. Keeps every query parameter (utm, ref, an old `ui=v2`…) and sets the ones the target needs
 * (they win over a parameter with the same name).
 */
export function v2RedirectTarget(route: V2RedirectRoute, opts: { locale: string; search?: SearchInput }): string {
  const rule = V2_REDIRECTS[route];
  const q = toSearchParams(opts.search);
  for (const [k, v] of Object.entries(rule.set ?? {})) q.set(k, v);
  const qs = q.toString();
  return `${appPath(opts.locale, rule.to)}${qs ? `?${qs}` : ""}${rule.hash ? `#${rule.hash}` : ""}`;
}

/**
 * `path` with every parameter of `search` kept (utm, ref, `ui`…), minus `drop`, plus `set` (which wins). Used by the
 * redirects that already apply to everyone (`/matches` → `/jobs` (Para ti is the default view), `/prepare?job=` → `/jobs?job=`, APP-515),
 * so links from e-mails and notifications keep their tracking and options.
 */
export function withQuery(path: string, search: SearchInput, set: Record<string, string> = {}, drop: string[] = []): string {
  const q = toSearchParams(search);
  for (const k of drop) q.delete(k);
  for (const [k, v] of Object.entries(set)) q.set(k, v);
  const qs = q.toString();
  return qs ? `${path}?${qs}` : path;
}

/**
 * The App exists in EN/PT/ES only (APP-539 QA M2): `/fr/app/platforms?x=1` → `/app/platforms?x=1` (English has no
 * prefix), keeping the rest of the path and the query. Anything that is not an App path falls back to `/app`.
 */
export function englishAppPath(requested: string | null | undefined): string {
  const m = /^\/[a-z]{2}(\/app(?:[/?#][^\s]*)?)$/.exec(requested ?? "");
  if (!m || m[1]!.startsWith("/app//")) return "/app";
  return m[1]!;
}

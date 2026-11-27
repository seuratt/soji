import type { PageSkeletonProps, SkeletonBlock } from "@/components/app/v2/ui/skeleton";

/**
 * APP-545 · page navigation pending (pure rules, tested).
 *
 * The App Router keeps the old page on screen until the next one arrives. In v2 the shell shows that a click was
 * taken: the old page dims at once and, after 300 ms, a skeleton of the target page covers it. These rules decide
 * whether a click or a programmatic push is a server navigation and what the target looks like.
 */

/** Query keys handled in the browser (URL layers, client filters): changing only these is not a server navigation. */
const SHALLOW = new Set(["job", "app", "platform", "cmp", "compare", "edit", "check", "cv", "goal", "view", "q", "f", "st", "ui", "v2ready", "slow"]);
/** Query keys a server page reads to render a different tab or period: same page, but the content area reloads. */
const SERVER = new Set(["tab", "p", "t", "y"]);

export type NavIntent = "page" | "scope" | null;

const strip = (s: string) => (s.length > 1 && s.endsWith("/") ? s.slice(0, -1) : s);

/**
 * What a navigation from `current` to `target` means for the App shell. `base` is the App root (e.g. "/pt/app").
 * "page" = another page of the App; "scope" = same page, a server tab/period changes; null = nothing to show (other
 * origin, outside the App, same URL, hash only, or only browser-handled query keys).
 */
export function navIntent(current: URL, target: URL, base: string): NavIntent {
  if (target.origin !== current.origin) return null;
  const tp = strip(target.pathname);
  const b = strip(base);
  if (tp !== b && !tp.startsWith(`${b}/`)) return null;
  if (tp !== strip(current.pathname)) return "page";
  const keys = new Set([...current.searchParams.keys(), ...target.searchParams.keys()]);
  let server = false;
  for (const k of keys) {
    if ((current.searchParams.get(k) ?? null) === (target.searchParams.get(k) ?? null)) continue;
    if (SERVER.has(k)) server = true;
    else if (!SHALLOW.has(k)) return "page";
  }
  return server ? "scope" : null;
}

const rows = (count: number, extra: Partial<Extract<SkeletonBlock, { kind: "rows" }>> = {}): SkeletonBlock => ({ kind: "rows", count, ...extra });

/** The page skeleton for a target path (shape of the real page). Unknown pages get a generic header + list. */
export function routeSkeleton(pathname: string, search: string, base: string): PageSkeletonProps {
  const rel = strip(pathname).slice(strip(base).length).replace(/^\//, "");
  const seg = rel.split("/")[0] ?? "";
  const params = new URLSearchParams(search);
  switch (seg) {
    case "":
      return { header: "greeting", blocks: [{ kind: "stats", count: 3, bar: true }, rows(4, { leading: true }), rows(4)], aside: [{ kind: "panel", lines: 3 }, rows(1, { leading: true })] };
    case "jobs":
    case "matches":
      return { header: "page", actions: true, blocks: [{ kind: "toolbar" }, rows(8, { title: false })] };
    case "applications":
      return { header: "page", actions: true, blocks: [{ kind: "filters", count: 6 }, rows(3), rows(4)] };
    case "finance": {
      if (rel.startsWith("finance/statement")) return { header: "back", blocks: [{ kind: "form", fields: 2 }, rows(4)] };
      const tab = params.get("tab");
      const blocks: SkeletonBlock[] = tab === "movements" ? [{ kind: "toolbar" }, rows(8, { leading: true })] : tab === "platforms" ? [rows(5)] : [{ kind: "stats", count: 3, bar: true }, rows(4)];
      return { header: "page", actions: true, tabs: 3, blocks };
    }
    case "platforms":
    case "work":
      return { header: "page", actions: true, tabs: 3, blocks: [rows(5)] };
    case "profile":
    case "cv":
    case "cv-check":
      return { header: "avatar", actions: true, blocks: [rows(1, { leading: true, title: false }), rows(3, { leading: true }), { kind: "panel", lines: 4 }, rows(1, { leading: true })] };
    case "calendar":
      return { header: "page", actions: true, blocks: [{ kind: "toolbar" }, { kind: "grid", title: false }, rows(3)] };
    case "vault":
    case "report":
    case "year":
    case "payouts":
      return { header: "back", actions: true, tabs: seg === "report" ? 2 : 0, blocks: [{ kind: "stats", count: 4 }, rows(4)] };
    case "calculator":
      return { header: "back", blocks: [{ kind: "form", fields: 4 }, { kind: "chart", bars: 8 }] };
    case "interview":
    case "scam-check":
    case "human-review":
      return { header: "page", actions: true, blocks: [{ kind: "form", fields: 3 }, rows(3)] };
    case "settings":
      return { header: "page", actions: true, blocks: [{ kind: "form", fields: 3 }, rows(4), rows(3)] };
    case "billing":
      return { header: "page", blocks: [{ kind: "panel", lines: 3 }, rows(3)] };
    case "help":
      return { header: "page", actions: true, blocks: [{ kind: "toolbar" }, rows(5)] };
    default:
      return { header: "page", blocks: [rows(5)] };
  }
}

/** Skeleton blocks for the content scope of a same-page server tab change (no header: it stays on screen). */
export function scopeSkeleton(pathname: string, search: string, base: string): SkeletonBlock[] {
  const page = routeSkeleton(pathname, search, base);
  return page.blocks;
}

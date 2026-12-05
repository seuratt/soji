import { destinations } from "../shell/nav-config";

/**
 * Motion spec M1: the direction of a screen change, from the paths alone. Going deeper (Dinheiro → a tool page) moves
 * forward, coming back up moves back, a sibling (sidebar to sidebar, Hoje included) has no direction (the content just
 * fades in).
 *
 * Paths are read as a logical tree, not as URL segments: the App root (`/pt/app`, Hoje) is a section like the others,
 * and the flat tool routes (`/report`, `/calculator`, `/year`, `/vault`, `/payouts`, `/platforms`, `/work` under
 * Dinheiro; `/matches`, `/scam-check`, `/prepare` under Vagas; …) sit one level below their section (`VIEW_PARENT`,
 * derived from the navigation's sub-routes so the two never disagree).
 */
export type ViewDirection = "fwd" | "back" | "none";

const TODAY = "today";

/** First URL segment of a sub-route → the first segment of the section it belongs to (Hoje is `today`). */
export const VIEW_PARENT: Readonly<Record<string, string>> = (() => {
  const base = "/b";
  const seg = (href: string) => (href === base ? TODAY : href.slice(base.length + 1).split("/")[0]!);
  const out: Record<string, string> = {};
  for (const d of destinations(base)) for (const m of d.match) out[seg(m)] = seg(d.href);
  return out;
})();

/** `/pt/app/report?x` → ["finance", "report"]; `/pt/app` → ["today"]. Paths outside an App base keep their segments. */
export function logicalPath(path: string): string[] {
  const segs = path.split(/[?#]/)[0]!.split("/").filter(Boolean);
  const at = segs.indexOf("app");
  if (at < 0) return segs;
  const rel = segs.slice(at + 1);
  if (!rel.length) return [TODAY];
  const parent = VIEW_PARENT[rel[0]!];
  return parent ? [parent, ...rel] : rel;
}

const startsWith = (long: string[], short: string[]) => short.every((s, i) => long[i] === s);

export function viewDirection(from: string | null, to: string): ViewDirection {
  if (!from || from === to) return "none";
  const a = logicalPath(from);
  const b = logicalPath(to);
  if (b.length > a.length && startsWith(b, a)) return "fwd";
  if (b.length < a.length && startsWith(a, b)) return "back";
  return "none";
}

/**
 * v2 navigation (PLANO_REDESIGN_UX_UI.md §5.1, APP-511): six destinations in the desktop sidebar (Calendar is its own
 * page since the calendar move; before it was a sub-route of Candidaturas). The phone bottom bar keeps five
 * (`TABBAR_KEYS`): six labels do not fit at 320 px (see SOJI_APP_UI.md §5 "Shell"), so on phones Calendar opens from
 * the account menu, from Hoje ("Esta semana") and from ⌘K. Academy, Plan, Settings and Help live in the account menu.
 * Pure functions so the active rules are unit tested.
 */
export type DestinationKey = "today" | "jobs" | "applications" | "calendar" | "money" | "profile";

export type Destination = { key: DestinationKey; href: string; match: string[] };

/** Sub-routes that keep a destination highlighted (they are reached from inside it). */
export function destinations(base: string): Destination[] {
  const p = (s: string) => `${base}/${s}`;
  return [
    { key: "today", href: base, match: [p("progress")] }, // APP-554: Progresso is reached from Hoje and the top bar
    { key: "jobs", href: p("jobs"), match: [p("matches"), p("scam-check"), p("prepare")] },
    { key: "applications", href: p("applications"), match: [p("interview")] },
    { key: "calendar", href: p("calendar"), match: [] },
    { key: "money", href: p("finance"), match: [p("platforms"), p("work"), p("vault"), p("report"), p("year"), p("calculator"), p("payouts")] },
    { key: "profile", href: p("profile"), match: [p("cv"), p("cv-check"), p("human-review")] },
  ];
}

/** The destinations of the phone bottom bar (< 900 px), in order: every destination except Calendar. */
export const TABBAR_KEYS: readonly DestinationKey[] = ["today", "jobs", "applications", "money", "profile"];

export function tabbarDestinations(base: string): Destination[] {
  return destinations(base).filter((d) => TABBAR_KEYS.includes(d.key));
}

/**
 * Destinations the account menu lists: below 900 px (no sidebar) every destination the bottom bar leaves out
 * (Calendar), so each one stays one tap away on phones and tablets; none on desktop, where the sidebar has all six.
 * `wide` is the shell's device class (`useAppWidth`); its server snapshot is "narrow", but the menu content only
 * renders when opened (after hydration), so there is no SSR mismatch.
 */
export function accountMenuDestinations(base: string, width: "narrow" | "compact" | "wide"): Destination[] {
  if (width === "wide") return [];
  return destinations(base).filter((d) => !TABBAR_KEYS.includes(d.key));
}

const strip = (s: string) => (s.length > 1 && s.endsWith("/") ? s.slice(0, -1) : s);

/** `href` matches the path itself or any path below it; the home only matches itself. */
export function pathMatches(pathname: string, href: string, base: string): boolean {
  const path = strip(pathname);
  if (strip(href) === strip(base)) return path === strip(base);
  return path === href || path.startsWith(`${href}/`);
}

/** The destination the current path belongs to, or null (account pages such as Plan, Settings, Help, Academy). */
export function activeDestination(pathname: string, base: string): DestinationKey | null {
  for (const d of destinations(base)) {
    if (pathMatches(pathname, d.href, base) || d.match.some((m) => pathMatches(pathname, m, base))) return d.key;
  }
  return null;
}

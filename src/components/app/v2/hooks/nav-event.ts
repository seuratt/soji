/**
 * APP-545 · programmatic navigation notice. Prefer `useNavigate()` (`hooks/use-navigate.ts`), which calls these for you.
 * `announceNav(href)` right before a router push makes the v2 shell show the pending state (dim + skeleton after
 * 300 ms) as it does for link clicks. `cancelNav()` tells the shell a navigation it saw starting will not happen (e.g. the
 * unsaved-changes guard held a link click).
 */
export const NAV_EVENT = "v2:nav";
export const NAV_CANCEL_EVENT = "v2:nav-cancel";
export function announceNav(href: string) {
  if (typeof window !== "undefined") window.dispatchEvent(new CustomEvent<string>(NAV_EVENT, { detail: href }));
}
export function cancelNav() {
  if (typeof window !== "undefined") window.dispatchEvent(new Event(NAV_CANCEL_EVENT));
}

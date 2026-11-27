/**
 * APP-545 · programmatic navigation notice. Call `announceNav(href)` right before `router.push(href)` (menus, ⌘K,
 * toasts) so the v2 shell shows the pending state (dim + skeleton after 300 ms) as it does for link clicks.
 */
export const NAV_EVENT = "v2:nav";
export function announceNav(href: string) {
  if (typeof window !== "undefined") window.dispatchEvent(new CustomEvent<string>(NAV_EVENT, { detail: href }));
}

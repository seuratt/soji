/**
 * App v3 · browser-like tabs in the top bar (Pedro, 2026-12-13, OpenBot's tab row). Pure state, unit tested.
 *
 * - The active tab follows the page: navigating changes its address and title (like a browser tab), it never opens a
 *   new tab by itself.
 * - "+" opens a new tab on Hoje; a click on a tab goes to its address; × closes it (the neighbour becomes active).
 * - A pinned tab stays first, has no ×, and keeps its address: navigating from it opens a new tab instead.
 * - At most MAX_TABS; the oldest unpinned, inactive tab leaves first. Saved per browser (localStorage).
 */
export type ShellTab = { id: string; href: string; title: string; pinned?: boolean };
export type TabsState = { tabs: ShellTab[]; active: string };

export const MAX_TABS = 8;
export const TABS_KEY = "soji.v3.tabs";

let seq = 0;
export const newTabId = () => `t${Date.now().toString(36)}${(seq++).toString(36)}`;

export function initialTabs(href: string, title: string, id = newTabId()): TabsState {
  return { tabs: [{ id, href, title }], active: id };
}

/** Drops broken saved data; makes sure the active tab exists. */
export function sanitize(raw: unknown, base: string): TabsState | null {
  if (!raw || typeof raw !== "object") return null;
  const r = raw as { tabs?: unknown; active?: unknown };
  if (!Array.isArray(r.tabs)) return null;
  const tabs = r.tabs
    .filter((t): t is ShellTab => !!t && typeof t.id === "string" && typeof t.href === "string" && typeof t.title === "string" && t.href.startsWith(base))
    .slice(0, MAX_TABS)
    .map((t) => ({ id: t.id, href: t.href, title: t.title.slice(0, 80), ...(t.pinned ? { pinned: true } : {}) }));
  if (!tabs.length) return null;
  const active = typeof r.active === "string" && tabs.some((t) => t.id === r.active) ? r.active : tabs[0]!.id;
  return { tabs: order(tabs), active };
}

const order = (tabs: ShellTab[]) => [...tabs.filter((t) => t.pinned), ...tabs.filter((t) => !t.pinned)];

function cap(s: TabsState): TabsState {
  let tabs = s.tabs;
  while (tabs.length > MAX_TABS) {
    const drop = tabs.find((t) => !t.pinned && t.id !== s.active);
    if (!drop) break;
    tabs = tabs.filter((t) => t !== drop);
  }
  return { ...s, tabs };
}

/** The page changed (link, back, ⌘K…): the active tab takes the new address and title. */
export function onNavigate(s: TabsState, href: string, title: string, id = newTabId()): TabsState {
  const cur = s.tabs.find((t) => t.id === s.active);
  if (!cur) return cap({ tabs: [...s.tabs, { id, href, title }], active: id });
  if (cur.href === href) return cur.title === title || !title ? s : { ...s, tabs: s.tabs.map((t) => (t.id === cur.id ? { ...t, title } : t)) };
  // Another tab already shows this address (e.g. back to it): select it instead of duplicating.
  const same = s.tabs.find((t) => t.href === href);
  if (same) return { ...s, active: same.id, tabs: title ? s.tabs.map((t) => (t.id === same.id ? { ...t, title } : t)) : s.tabs };
  if (cur.pinned) return cap({ tabs: [...s.tabs, { id, href, title }], active: id });
  return { ...s, tabs: s.tabs.map((t) => (t.id === cur.id ? { ...t, href, title } : t)) };
}

export function openTab(s: TabsState, href: string, title: string, id = newTabId()): TabsState {
  return cap({ tabs: [...s.tabs, { id, href, title }], active: id });
}

/** Closes a tab; returns where to go when the active one closed (null = stay). The last tab never closes. */
export function closeTab(s: TabsState, id: string): { state: TabsState; goTo: string | null } {
  const i = s.tabs.findIndex((t) => t.id === id);
  if (i < 0 || s.tabs.length === 1 || s.tabs[i]!.pinned) return { state: s, goTo: null };
  const tabs = s.tabs.filter((t) => t.id !== id);
  if (s.active !== id) return { state: { ...s, tabs }, goTo: null };
  const next = tabs[Math.min(i, tabs.length - 1)]!;
  return { state: { tabs, active: next.id }, goTo: next.href };
}

export function selectTab(s: TabsState, id: string): { state: TabsState; goTo: string | null } {
  const t = s.tabs.find((x) => x.id === id);
  if (!t || id === s.active) return { state: s, goTo: null };
  return { state: { ...s, active: id }, goTo: t.href };
}

export function togglePin(s: TabsState, id: string): TabsState {
  return { ...s, tabs: order(s.tabs.map((t) => (t.id === id ? { ...t, pinned: !t.pinned || undefined } : t)).map(({ pinned, ...t }) => (pinned ? { ...t, pinned } : t))) };
}

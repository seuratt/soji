"use client";

import * as React from "react";

/**
 * App v3 (Pedro, 2026-12-13 · AUDITORIA_MOTION_OPENBOT_PRO_V3_2026-12-13.md). The shell provides whether this person
 * sees the v3 layer; portalled layers read it through React context like any other component.
 * Visual rules live in app-v3.css under `body[data-v3]`; this context only drives behaviour (no tips, docked panels,
 * theme sweep).
 */
const V3Context = React.createContext(false);

export const V3Provider = ({ on, children }: { on: boolean; children: React.ReactNode }) => <V3Context.Provider value={on}>{children}</V3Context.Provider>;

export const useV3 = () => React.useContext(V3Context);

/** Width from which v3 shows an object panel docked beside its list instead of over it (sidebar + list + panel fit). */
export const DOCK_MIN_WIDTH = 1180;

function subscribeWide(cb: () => void) {
  const mq = window.matchMedia(`(min-width: ${DOCK_MIN_WIDTH}px)`);
  mq.addEventListener("change", cb);
  return () => mq.removeEventListener("change", cb);
}
const readWide = () => window.matchMedia(`(min-width: ${DOCK_MIN_WIDTH}px)`).matches;

/**
 * v3 list + detail: true while v3 is on and the window is wide enough for the panel to sit beside the list.
 * False on the server and on the first client render (the panel opens on a click, after hydration, so this never flickers).
 */
export function useDockedPanels(): boolean {
  const v3 = useV3();
  const wide = React.useSyncExternalStore(subscribeWide, readWide, () => false);
  return v3 && wide;
}

/**
 * v3 theme change: the new theme is revealed in a circle growing from the control that was used (View Transitions).
 * The class is switched inside the transition (next-themes applies it in an effect, too late for the snapshot); next-themes
 * then stores the choice. Without View Transitions, or with reduced motion, the theme just changes.
 */
export function sweepTheme(value: string, setTheme: (t: string) => void, from?: { x: number; y: number }) {
  const d = document as Document & { startViewTransition?: (cb: () => void) => { ready: Promise<void>; finished: Promise<void> } };
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const root = document.documentElement;
  const dark = value === "dark" || (value === "system" && window.matchMedia("(prefers-color-scheme: dark)").matches);
  // A hidden tab aborts a view transition, so it just switches there.
  if (!d.startViewTransition || reduce || document.visibilityState !== "visible" || dark === root.classList.contains("dark")) {
    setTheme(value);
    return;
  }
  const x = from?.x ?? window.innerWidth - 48;
  const y = from?.y ?? 30;
  const r = Math.hypot(Math.max(x, window.innerWidth - x), Math.max(y, window.innerHeight - y));
  root.classList.add("v3-sweeping");
  const t = d.startViewTransition(() => {
    root.classList.toggle("dark", dark);
    root.classList.toggle("light", !dark);
    root.style.colorScheme = dark ? "dark" : "light";
    setTheme(value);
  });
  t.ready
    .then(() =>
      root.animate(
        { clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${r}px at ${x}px ${y}px)`] },
        { duration: 480, easing: "cubic-bezier(.23, 1, .32, 1)", pseudoElement: "::view-transition-new(root)" },
      ),
    )
    .catch(() => {});
  // An aborted transition rejects `finished` too (the theme change itself still ran in the callback).
  t.finished.catch(() => {}).finally(() => root.classList.remove("v3-sweeping"));
}

/** Centre of the element that triggered a menu, for `sweepTheme` (the menu item itself is gone by then). */
export function centerOf(el: Element | null | undefined): { x: number; y: number } | undefined {
  if (!el) return undefined;
  const r = el.getBoundingClientRect();
  return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
}

/**
 * v3 list + detail: marks the list row whose panel is docked open (`data-v3-selected`, styled in app-v3.css).
 * The attribute is not managed by React, so a re-render of the row keeps it; the cleanup removes it.
 */
export function useSelectedRow(selector: string | null) {
  React.useEffect(() => {
    if (!selector) return;
    const els = Array.from(document.querySelectorAll<HTMLElement>(selector));
    els.forEach((el) => el.setAttribute("data-v3-selected", ""));
    return () => els.forEach((el) => el.removeAttribute("data-v3-selected"));
  }, [selector]);
}

/**
 * v3 list + detail: while a docked panel is open, `<body data-v3-dock>` gives the page a right margin the panel's width
 * (app-v3.css), so the list stays fully visible beside it. Removed as soon as the panel closes.
 */
export function useDockSpace(active: boolean) {
  React.useEffect(() => {
    if (!active) return;
    document.body.dataset.v3Dock = "";
    return () => {
      delete document.body.dataset.v3Dock;
    };
  }, [active]);
}

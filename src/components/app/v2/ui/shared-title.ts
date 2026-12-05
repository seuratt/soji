"use client";

import { flushSync } from "react-dom";

/** The one shared-element name of the App (motion spec M2): a row's title and the side panel's title. */
export const SHARED_TITLE = "v2-shared-title";
/** Put on the panel title (SheetTitle className). */
export const SHARED_TITLE_CLASS = "v2-shared-title";

type VT = { finished: Promise<void> };
type DocWithVT = Document & { startViewTransition?: (cb: () => void) => VT };

/**
 * Opens a side panel so the row's title flies into the panel's heading (View Transitions). `from` is the clicked row
 * hit area (or any element inside the row); `open` must render the panel (it runs inside flushSync). Falls back to a plain
 * `open()` without View Transitions support, with reduced motion, without a title, or when a panel is already open
 * (two elements with one name would cancel the transition).
 */
export function openWithSharedTitle(from: Element | null | undefined, open: () => void) {
  const doc = typeof document !== "undefined" ? (document as DocWithVT) : null;
  const title = from?.querySelector<HTMLElement>(".v2-row-title") ?? null;
  const reduce = typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
  if (!doc?.startViewTransition || !title || reduce || doc.querySelector(`.${SHARED_TITLE_CLASS}`)) return open();
  title.style.setProperty("view-transition-name", SHARED_TITLE);
  doc.documentElement.setAttribute("data-v2-vt", "");
  try {
    const t = doc.startViewTransition(() => {
      title.style.removeProperty("view-transition-name");
      flushSync(open);
    });
    void t.finished.finally(() => doc.documentElement.removeAttribute("data-v2-vt"));
  } catch {
    title.style.removeProperty("view-transition-name");
    doc.documentElement.removeAttribute("data-v2-vt");
    open();
  }
}

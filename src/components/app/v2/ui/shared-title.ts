"use client";

import { flushSync } from "react-dom";
import { tokenMs } from "../hooks/flip";

/** The one shared-element name of the App (motion spec M2): a row's title and the side panel's title. */
export const SHARED_TITLE = "v2-shared-title";
/** Put on the panel title (SheetTitle className). */
export const SHARED_TITLE_CLASS = "v2-shared-title";

type VT = { finished: Promise<void> };
type DocWithVT = Document & { startViewTransition?: (cb: () => void | Promise<void>) => VT };

/**
 * Resolves with the first element matching `selector` under `root`, or null after `maxMs`. Watches DOM mutations
 * (not animation frames: rendering is paused while a View Transition waits for its callback).
 */
export function waitForElement(root: ParentNode & Node, selector: string, maxMs: number): Promise<HTMLElement | null> {
  const now = root.querySelector<HTMLElement>(selector);
  if (now) return Promise.resolve(now);
  return new Promise((resolve) => {
    let done = false;
    const finish = (el: HTMLElement | null) => {
      if (done) return;
      done = true;
      obs.disconnect();
      window.clearTimeout(timer);
      resolve(el);
    };
    const obs = new MutationObserver(() => {
      const el = root.querySelector<HTMLElement>(selector);
      if (el) finish(el);
    });
    obs.observe(root, { childList: true, subtree: true });
    const timer = window.setTimeout(() => finish(null), maxMs);
  });
}

/**
 * Marks a sheet as already entered (its own slide is skipped) until it starts closing: the mark is removed as soon as
 * `data-state` leaves "open", so a panel reopened during its exit animation (same element, kept by Radix) slides in.
 */
export function markEntered(sheet: HTMLElement) {
  sheet.setAttribute("data-v2-entered", "");
  const obs = new MutationObserver(() => {
    if (sheet.getAttribute("data-state") === "open" && sheet.isConnected) return;
    sheet.removeAttribute("data-v2-entered");
    obs.disconnect();
  });
  obs.observe(sheet, { attributes: true, attributeFilter: ["data-state"] });
}

/**
 * Opens a side panel so the row's title flies into the panel's heading (View Transitions). `from` is the clicked row
 * hit area (or any element inside the row); `open` renders the panel. Panels opened through the URL render inside a
 * React transition, after `open()` returns, so the View Transition callback waits (at most `--v2-dur-slow`) until the
 * panel's title exists; it resolves anyway when it does not appear. The sheet is marked as already entered
 * (`data-v2-entered`, `markEntered`) so its own slide neither shows in the snapshot nor restarts afterwards; the mark
 * goes when the sheet starts closing.
 * Falls back to a plain `open()` without View Transitions support, with reduced motion, without a title, or when a
 * panel is already open (two elements with one name would cancel the transition).
 * Closing has no reverse flight: panels close from several paths (X, Esc, scrim, swipe, browser back) and keep their
 * own exit slide.
 */
export function openWithSharedTitle(from: Element | null | undefined, open: () => void) {
  const doc = typeof document !== "undefined" ? (document as DocWithVT) : null;
  const title = from?.querySelector<HTMLElement>(".v2-row-title") ?? null;
  const reduce = typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
  if (!doc?.startViewTransition || !title || reduce || doc.querySelector(`.${SHARED_TITLE_CLASS}`)) return open();
  const maxMs = tokenMs(getComputedStyle(title).getPropertyValue("--v2-dur-slow"), 320);
  title.style.setProperty("view-transition-name", SHARED_TITLE);
  try {
    doc.startViewTransition(async () => {
      title.style.removeProperty("view-transition-name");
      flushSync(open);
      const heading = await waitForElement(doc.body, `.${SHARED_TITLE_CLASS}`, maxMs);
      const sheet = heading?.closest<HTMLElement>(".v2-sheet");
      if (sheet) markEntered(sheet);
    });
  } catch {
    title.style.removeProperty("view-transition-name");
    open();
  }
}

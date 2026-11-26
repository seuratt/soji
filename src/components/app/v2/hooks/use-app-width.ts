"use client";

import * as React from "react";

/**
 * Device class of the App (APP-511): "narrow" (< 560 px), "compact" (560–899 px) or "wide" (≥ 900 px), measured on the
 * v2 shell and written by it on `<body data-app-w>` (and `data-app-fab` while the floating + button is visible).
 *
 * Why an attribute on <body> and not only `@container app`: Radix layers (sheets, dialogs, menus, toasts, select
 * popovers) are portalled to <body>, outside every container, so they need a class they can read. Content inside the
 * page keeps using `@container app` for space rules (StatStrip 2+1, hidden labels).
 *
 * Without the shell (sign-in pages) the attribute is missing and the viewport decides, with the same breakpoints.
 * Server snapshot: "narrow" (mobile-first; the first client render after hydration corrects it).
 */
export type AppWidth = "narrow" | "compact" | "wide";

export const APP_NARROW_MAX = 559;
export const APP_COMPACT_MAX = 899;

/** Device class for a shell width in px. */
export function appWidthFor(px: number): AppWidth {
  if (px <= APP_NARROW_MAX) return "narrow";
  if (px <= APP_COMPACT_MAX) return "compact";
  return "wide";
}

function viewportClass(): AppWidth {
  if (window.matchMedia(`(max-width: ${APP_NARROW_MAX}px)`).matches) return "narrow";
  if (window.matchMedia(`(max-width: ${APP_COMPACT_MAX}px)`).matches) return "compact";
  return "wide";
}

function subscribe(cb: () => void) {
  const mo = new MutationObserver(cb);
  mo.observe(document.body, { attributes: true, attributeFilter: ["data-app-w", "data-app-fab", "data-app-fbar"] });
  const queries = [APP_NARROW_MAX, APP_COMPACT_MAX].map((px) => window.matchMedia(`(max-width: ${px}px)`));
  queries.forEach((q) => q.addEventListener("change", cb));
  return () => {
    mo.disconnect();
    queries.forEach((q) => q.removeEventListener("change", cb));
  };
}

function snapshot(): AppWidth {
  const v = document.body.dataset.appW;
  return v === "narrow" || v === "compact" || v === "wide" ? v : viewportClass();
}

/** Current device class; re-renders when the shell (or, without it, the viewport) changes class. */
export function useAppWidth(): AppWidth {
  return React.useSyncExternalStore(subscribe, snapshot, () => "narrow");
}

/** true while the shell shows the floating + button (phones and tablets): toasts sit above it. */
export function useAppFab(): boolean {
  return React.useSyncExternalStore(subscribe, () => document.body.dataset.appFab === "1", () => false);
}

/**
 * Height in px of the visible FloatingBar (APP-518), written by it on `<body data-app-fbar>`; 0 when there is none or it
 * is hidden under a layer. Toasts sit above it, so a "Desfazer" never covers "Comparar".
 */
export function useAppFloatingBar(): number {
  return React.useSyncExternalStore(subscribe, () => Number(document.body.dataset.appFbar) || 0, () => 0);
}

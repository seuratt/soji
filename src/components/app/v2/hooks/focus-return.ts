/**
 * Where focus goes when the element that had it disappears (APP-507, QA O2): a deleted row, a menu item, the trigger
 * of a layer that was removed while it was open. Without this, focus falls to <body> and keyboard and screen-reader
 * users lose their place.
 *
 * Order: an explicit `after` target (next/previous row, the section title) if it is still in the page; otherwise keep
 * the current focus if it is still valid; otherwise the page fallback: `#main` (v2 shell), `#app-main` (v1 shell),
 * the page `h1`, or `main`.
 */
export type FocusTarget = { isConnected: boolean; focus: (o?: FocusOptions) => void };

export function chooseFocus(o: {
  active: FocusTarget | null;
  isBody: boolean;
  after?: FocusTarget | null;
  fallback: FocusTarget | null;
}): FocusTarget | null {
  if (o.after?.isConnected) return o.after;
  if (o.active && o.active.isConnected && !o.isBody) return null; // focus is fine where it is
  return o.fallback?.isConnected ? o.fallback : null;
}

export const FALLBACK_SELECTORS = ["#main", "#app-main", "main h1", "h1", "main"];

export function pageFallback(doc: Document = document): HTMLElement | null {
  for (const sel of FALLBACK_SELECTORS) {
    const el = doc.querySelector<HTMLElement>(sel);
    if (el) {
      if (el.tabIndex < 0 && !el.hasAttribute("tabindex")) el.setAttribute("tabindex", "-1");
      return el;
    }
  }
  return null;
}

/** Moves focus when needed (see `chooseFocus`). Runs after the next paint so removed rows are already gone. */
export function restoreFocusSoon(after?: () => HTMLElement | null) {
  if (typeof window === "undefined") return;
  requestAnimationFrame(() =>
    requestAnimationFrame(() => {
      const active = document.activeElement as HTMLElement | null;
      const target = chooseFocus({
        active,
        isBody: !active || active === document.body,
        after: after?.() ?? null,
        fallback: pageFallback(),
      });
      target?.focus({ preventScroll: true });
    }),
  );
}

/** For layers: focus to the element that had it before opening, or the page fallback if it is gone. */
export function returnFocus(prev: HTMLElement | null) {
  const target = prev && prev.isConnected && prev !== document.body ? prev : pageFallback();
  target?.focus({ preventScroll: true });
}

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

/**
 * Keeps focus on `target` for `ms` against programmatic focus moves that the person did not cause (APP-537): when a
 * toast leaves, Sonner hands focus back to whatever had it before the toast (~0.4 s later), which would undo a move made
 * by `focusAfter`/`focusAfterUndo`. Any key press or pointer press by the person ends the guard at once, so it never
 * fights a real choice. Pure decision in `shouldReclaim` (tested).
 */
export function shouldReclaim(o: { userActed: boolean; targetConnected: boolean; nowFocused: Element | null; target: Element }): boolean {
  if (o.userActed || !o.targetConnected) return false;
  return o.nowFocused !== o.target;
}

export function guardFocus(target: HTMLElement, ms = 1200) {
  if (typeof window === "undefined") return;
  let userActed = false;
  const acted = () => {
    userActed = true;
    stop();
  };
  const onFocusIn = () => {
    // Let the move land, then decide (Sonner focuses in its own task).
    window.setTimeout(() => {
      if (shouldReclaim({ userActed, targetConnected: target.isConnected, nowFocused: document.activeElement, target })) target.focus({ preventScroll: true });
    }, 0);
  };
  const stop = () => {
    document.removeEventListener("keydown", acted, true);
    document.removeEventListener("pointerdown", acted, true);
    document.removeEventListener("focusin", onFocusIn, true);
    window.clearTimeout(timer);
  };
  document.addEventListener("keydown", acted, true);
  document.addEventListener("pointerdown", acted, true);
  document.addEventListener("focusin", onFocusIn, true);
  const timer = window.setTimeout(stop, ms);
}

/**
 * Moves focus when needed (see `chooseFocus`). Runs after the next paint so removed rows are already gone; a timer backs
 * up `requestAnimationFrame`, which is paused in background tabs. An explicit target is then guarded (`guardFocus`).
 */
export function restoreFocusSoon(after?: () => HTMLElement | null) {
  if (typeof window === "undefined") return;
  let done = false;
  const go = () => {
    if (done) return;
    done = true;
    const active = document.activeElement as HTMLElement | null;
    const explicit = after?.() ?? null;
    const target = chooseFocus({
      active,
      isBody: !active || active === document.body,
      after: explicit,
      fallback: pageFallback(),
    });
    target?.focus({ preventScroll: true });
    if (explicit && target === explicit) guardFocus(explicit);
  };
  requestAnimationFrame(() => requestAnimationFrame(go));
  window.setTimeout(go, 120);
}

/** For layers: focus to the element that had it before opening, or the page fallback if it is gone. */
export function returnFocus(prev: HTMLElement | null) {
  const target = prev && prev.isConnected && prev !== document.body ? prev : pageFallback();
  target?.focus({ preventScroll: true });
}

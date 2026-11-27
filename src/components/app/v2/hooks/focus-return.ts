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
 * Keeps focus on the element `resolve()` returns for `ms` (2 s) against programmatic focus moves that the person did not cause (APP-537): when a
 * toast leaves, Sonner hands focus back to whatever had it before the toast (~0.4 s later), which would undo a move made
 * by `focusAfter`/`focusAfterUndo`. Any key press or pointer press by the person ends the guard at once, so it never
 * fights a real choice. Pure decision in `shouldReclaim` (tested).
 */
export function shouldReclaim(o: { userActed: boolean; targetConnected: boolean; nowFocused: Element | null; target: Element; inLayer?: boolean }): boolean {
  // A layer that opened meanwhile (e.g. the hired dialog after a move) owns focus.
  if (o.userActed || !o.targetConnected || o.inLayer) return false;
  return o.nowFocused !== o.target;
}

export function guardFocus(resolve: () => HTMLElement | null, ms = 2000) {
  if (typeof window === "undefined") return;
  let userActed = false;
  const check = () => {
    // Re-resolved each time: the element can be remounted (a row moving back to its group) after it got focus.
    const target = resolve();
    if (!target) return;
    const now = document.activeElement;
    const inLayer = !!now?.closest('[role="dialog"], [role="alertdialog"], [role="menu"], [role="listbox"]');
    if (shouldReclaim({ userActed, targetConnected: target.isConnected, nowFocused: now, target, inLayer })) target.focus({ preventScroll: true });
  };
  const acted = () => {
    userActed = true;
    stop();
  };
  // Let a programmatic move land, then decide (Sonner focuses in its own task).
  const onFocusIn = () => window.setTimeout(check, 0);
  // A focused element that is removed sends focus to <body> without a focusin event: check on a short interval too.
  const tick = window.setInterval(check, 100);
  const stop = () => {
    document.removeEventListener("keydown", acted, true);
    document.removeEventListener("pointerdown", acted, true);
    document.removeEventListener("focusin", onFocusIn, true);
    window.clearInterval(tick);
    window.clearTimeout(timer);
  };
  document.addEventListener("keydown", acted, true);
  document.addEventListener("pointerdown", acted, true);
  document.addEventListener("focusin", onFocusIn, true);
  const timer = window.setTimeout(stop, ms);
}

/**
 * Moves focus when needed (see `chooseFocus`). Runs after the next paint so removed rows are already gone; a timer backs
 * up `requestAnimationFrame`, which is paused in background tabs. When an explicit target is asked for but is not in the
 * page yet (a restored row that comes back with the router refresh), it is looked for again every 60 ms for up to 1.5 s
 * before falling back (APP-537). An explicit target that got focus is then guarded (`guardFocus`).
 */
export function restoreFocusSoon(after?: () => HTMLElement | null) {
  if (typeof window === "undefined") return;
  let started = false;
  const deadline = Date.now() + 1500;
  const attempt = () => {
    const active = document.activeElement as HTMLElement | null;
    const explicit = after?.() ?? null;
    if (after && !explicit && Date.now() < deadline) {
      window.setTimeout(attempt, 60);
      return;
    }
    const target = chooseFocus({
      active,
      isBody: !active || active === document.body,
      after: explicit,
      fallback: pageFallback(),
    });
    target?.focus({ preventScroll: true });
    if (explicit && target === explicit && after) guardFocus(after);
  };
  const go = () => {
    if (started) return;
    started = true;
    attempt();
  };
  requestAnimationFrame(() => requestAnimationFrame(go));
  window.setTimeout(go, 120);
}

/** For layers: focus to the element that had it before opening, or the page fallback if it is gone. */
export function returnFocus(prev: HTMLElement | null) {
  const target = prev && prev.isConnected && prev !== document.body ? prev : pageFallback();
  target?.focus({ preventScroll: true });
}

"use client";

import * as React from "react";

/**
 * Measures the selected item inside `root` and returns the indicator's position (APP-506). Shared by Segmented and PageTabs.
 *
 * - `x`/`w` come from offsetLeft/offsetWidth, so they are relative to the root and ignore its scroll position.
 * - `ready` turns true one frame after the first measurement: the CSS only adds the transition when `[data-ready]` is set,
 *   so the first paint never animates from 0.
 * - A ResizeObserver on the root and on every item re-measures when the container, the labels or the font change.
 * - When the root scrolls horizontally (narrow screens), the selected item is kept in view without scrolling the page.
 */
export function measureIndicator(root: HTMLElement | null, selector: string): { x: number; w: number } | null {
  const el = root?.querySelector<HTMLElement>(selector);
  if (!root || !el) return null;
  return { x: el.offsetLeft, w: el.offsetWidth };
}

export function useSlidingIndicator(rootRef: React.RefObject<HTMLElement | null>, key: string, selector: string) {
  const [pos, setPos] = React.useState<{ x: number; w: number } | null>(null);
  const [ready, setReady] = React.useState(false);

  const measure = React.useCallback(() => {
    const next = measureIndicator(rootRef.current, selector);
    setPos((prev) => (next && prev && prev.x === next.x && prev.w === next.w ? prev : next));
  }, [rootRef, selector]);

  // Measure after every selection change (layout effect: before paint, no flicker).
  React.useLayoutEffect(() => {
    measure();
    const root = rootRef.current;
    const el = root?.querySelector<HTMLElement>(selector);
    if (root && el && root.scrollWidth > root.clientWidth) {
      const left = el.offsetLeft;
      const right = left + el.offsetWidth;
      if (left < root.scrollLeft) root.scrollTo({ left: left - 8 });
      else if (right > root.scrollLeft + root.clientWidth) root.scrollTo({ left: right - root.clientWidth + 8 });
    }
  }, [key, measure, rootRef, selector]);

  // Transitions only after the first measured paint.
  React.useEffect(() => {
    if (!pos || ready) return;
    const id = requestAnimationFrame(() => setReady(true));
    return () => cancelAnimationFrame(id);
  }, [pos, ready]);

  // Follow size changes of the container and of the items.
  React.useEffect(() => {
    const root = rootRef.current;
    if (!root || typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(() => measure());
    ro.observe(root);
    root.childNodes.forEach((n) => n instanceof Element && ro.observe(n));
    return () => ro.disconnect();
  }, [measure, rootRef]);

  const style = pos ? ({ "--v2-ind-x": `${pos.x}px`, "--v2-ind-w": `${pos.w}px`, "--v2-ind-w-n": String(pos.w) } as React.CSSProperties) : undefined;
  return { ready: ready && Boolean(pos), measured: Boolean(pos), style };
}

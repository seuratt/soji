"use client";

import * as React from "react";

/**
 * Measures the selected item inside a horizontal scroller and returns the indicator's position (APP-506). Shared by
 * Segmented and PageTabs.
 *
 * - `x`/`w` come from offsetLeft/offsetWidth, relative to the scroller, so they ignore its scroll position.
 * - `ready` turns true one frame after the first measurement: the CSS only adds the transition when `[data-ready]` is set,
 *   so the first paint never animates from 0.
 * - A ResizeObserver on the scroller and on every item re-measures when the container, the labels or the font change.
 * - When the items do not fit, the selected item is kept in view on mount and on every change. Only the scroller moves
 *   (`scrollTo` on it, like `scrollIntoView({ inline: "nearest" })` but never scrolling the page vertically).
 * - `fade` says which side still has hidden content ("start", "end", "both") so the CSS fades only that edge.
 */
export type Fade = "start" | "end" | "both" | undefined;

export function measureIndicator(root: HTMLElement | null, selector: string): { x: number; w: number } | null {
  const el = root?.querySelector<HTMLElement>(selector);
  if (!root || !el) return null;
  return { x: el.offsetLeft, w: el.offsetWidth };
}

/** Width of the Segmented edge fade (`--v2-fade` on `.v2-seg-scroll`); the selected item is scrolled clear of it. */
export const EDGE_FADE = 40;

export function fadeFor(scrollLeft: number, clientWidth: number, scrollWidth: number): Fade {
  if (scrollWidth - clientWidth <= 1) return undefined;
  const start = scrollLeft > 1;
  const end = scrollLeft + clientWidth < scrollWidth - 1;
  return start && end ? "both" : start ? "start" : end ? "end" : undefined;
}

export function useSlidingIndicator(rootRef: React.RefObject<HTMLElement | null>, key: string, selector: string) {
  const [pos, setPos] = React.useState<{ x: number; w: number } | null>(null);
  const [ready, setReady] = React.useState(false);
  const [fade, setFade] = React.useState<Fade>(undefined);

  const measure = React.useCallback(() => {
    const root = rootRef.current;
    const next = measureIndicator(root, selector);
    setPos((prev) => (next && prev && prev.x === next.x && prev.w === next.w ? prev : next));
    if (root) setFade(fadeFor(root.scrollLeft, root.clientWidth, root.scrollWidth));
  }, [rootRef, selector]);

  // Measure and keep the selected item in view after every selection change (layout effect: before paint).
  React.useLayoutEffect(() => {
    const root = rootRef.current;
    const el = root?.querySelector<HTMLElement>(selector);
    if (root && el && root.scrollWidth > root.clientWidth) {
      const pad = EDGE_FADE;
      const left = el.offsetLeft;
      const right = left + el.offsetWidth;
      if (left - pad < root.scrollLeft) root.scrollTo({ left: Math.max(0, left - pad) });
      else if (right + pad > root.scrollLeft + root.clientWidth) root.scrollTo({ left: right + pad - root.clientWidth });
    }
    measure();
  }, [key, measure, rootRef, selector]);

  // Transitions only after the first measured paint.
  React.useEffect(() => {
    if (!pos || ready) return;
    const id = requestAnimationFrame(() => setReady(true));
    return () => cancelAnimationFrame(id);
  }, [pos, ready]);

  // Follow size changes and scrolling.
  React.useEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    const onScroll = () => setFade(fadeFor(root.scrollLeft, root.clientWidth, root.scrollWidth));
    root.addEventListener("scroll", onScroll, { passive: true });
    let ro: ResizeObserver | undefined;
    if (typeof ResizeObserver !== "undefined") {
      ro = new ResizeObserver(() => measure());
      ro.observe(root);
      root.childNodes.forEach((n) => n instanceof Element && ro!.observe(n));
    }
    return () => {
      root.removeEventListener("scroll", onScroll);
      ro?.disconnect();
    };
  }, [measure, rootRef]);

  const style = pos ? ({ "--v2-ind-x": `${pos.x}px`, "--v2-ind-w": `${pos.w}px`, "--v2-ind-w-n": String(pos.w) } as React.CSSProperties) : undefined;
  return { ready: ready && Boolean(pos), measured: Boolean(pos), style, fade };
}

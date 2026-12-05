"use client";

import * as React from "react";

/** Horizontal position (0–100 %) of the pointer over an element, kept inside 15–85 % so the spot never leaves the button. */
export function auraX(clientX: number, left: number, width: number): number {
  if (!(width > 0)) return 50;
  const p = ((clientX - left) / width) * 100;
  return Math.round(Math.max(15, Math.min(85, p)));
}

/**
 * Motion spec M11: the light spot of every Pro CTA (`.v2-aura-cta`) leans towards the pointer while it hovers. One
 * delegated listener for the whole App (mounted by the shell), one style write per frame at most, horizontal only
 * (the spot stays under the label, so the label's contrast never changes). Touch, keyboard and reduced motion: centred.
 */
export function useAuraFollow() {
  React.useEffect(() => {
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
    let frame = 0;
    let last: HTMLElement | null = null;
    const onMove = (e: PointerEvent) => {
      if (e.pointerType !== "mouse") return;
      const el = (e.target as Element | null)?.closest?.<HTMLElement>(".v2-aura-cta") ?? null;
      if (last && last !== el) last.style.removeProperty("--v2-ax");
      last = el;
      if (!el || frame) return;
      frame = requestAnimationFrame(() => {
        frame = 0;
        const r = el.getBoundingClientRect();
        el.style.setProperty("--v2-ax", `${auraX(e.clientX, r.left, r.width)}%`);
      });
    };
    document.addEventListener("pointermove", onMove, { passive: true });
    return () => {
      document.removeEventListener("pointermove", onMove);
      cancelAnimationFrame(frame);
      last?.style.removeProperty("--v2-ax");
    };
  }, []);
}

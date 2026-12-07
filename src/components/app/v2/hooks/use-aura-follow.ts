"use client";

import * as React from "react";

/** Horizontal position (0–100 %) of the pointer over an element, kept inside 15–85 % so the spot never leaves the button. */
export function auraX(clientX: number, left: number, width: number): number {
  if (!(width > 0)) return 50;
  const p = ((clientX - left) / width) * 100;
  return Math.round(Math.max(15, Math.min(85, p)));
}

type AuraEl = Pick<HTMLElement, "getBoundingClientRect"> & { style: Pick<CSSStyleDeclaration, "setProperty" | "removeProperty"> };

/**
 * The pointer-follow state (pure enough to test with fake elements and frames). `move(el, x)` with the CTA under the
 * pointer (or null): leaving a CTA clears it at once, and the one style write per frame reads the LATEST element and
 * pointer x inside the frame, so a frame queued before the pointer left never writes again (clearing always wins).
 */
export function createAuraFollower(raf: (cb: () => void) => number, caf: (id: number) => void) {
  let frame = 0;
  let last: AuraEl | null = null;
  let x = 0;
  return {
    move(el: AuraEl | null, clientX: number) {
      if (last && last !== el) last.style.removeProperty("--v2-ax");
      last = el;
      x = clientX;
      if (!el || frame) return;
      frame = raf(() => {
        frame = 0;
        const cur = last;
        if (!cur) return;
        const r = cur.getBoundingClientRect();
        cur.style.setProperty("--v2-ax", `${auraX(x, r.left, r.width)}%`);
      });
    },
    dispose() {
      if (frame) caf(frame);
      frame = 0;
      last?.style.removeProperty("--v2-ax");
      last = null;
    },
  };
}

/**
 * Motion spec M11: the light spot of every Pro CTA (`.v2-aura-cta`) leans towards the pointer while it hovers. One
 * delegated listener for the whole App (mounted by the shell), one style write per frame at most, horizontal only
 * (the spot stays under the label, so the label's contrast never changes). Touch, keyboard and reduced motion: centred.
 */
export function useAuraFollow() {
  React.useEffect(() => {
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
    const f = createAuraFollower((cb) => requestAnimationFrame(cb), (id) => cancelAnimationFrame(id));
    const onMove = (e: PointerEvent) => {
      if (e.pointerType !== "mouse") return;
      f.move((e.target as Element | null)?.closest?.<HTMLElement>(".v2-aura-cta") ?? null, e.clientX);
    };
    const onLeave = () => f.move(null, 0); // the pointer left the window
    document.addEventListener("pointermove", onMove, { passive: true });
    document.documentElement.addEventListener("pointerleave", onLeave);
    return () => {
      document.removeEventListener("pointermove", onMove);
      document.documentElement.removeEventListener("pointerleave", onLeave);
      f.dispose();
    };
  }, []);
}

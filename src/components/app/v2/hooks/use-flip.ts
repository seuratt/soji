"use client";

import * as React from "react";
import { flipMoves, slideOffset, tokenMs, type FlipItem, type Offset } from "./flip";

const useIsoLayoutEffect = typeof window !== "undefined" ? React.useLayoutEffect : React.useEffect;

type Slide = { anim: Animation; from: Offset; el: HTMLElement };

/**
 * useFlip (motion spec M5/M6): after every render, elements inside `ref` that carry `attr` (e.g. "data-job") and whose
 * layout position changed since the previous render slide from where they are drawn to the new place (Web Animations,
 * transform only, `--v2-dur-slow` on `--v2-ease-spring`). One slide per real layout change: a re-render during a slide
 * does not restart or stack it, and positions are measured without the slide. Only rows in the viewport slide;
 * off-screen rows snap.
 *
 * M6 highlight is opt-in: an element that also carries `data-flip-group` (its group or column key, e.g. the status) and
 * whose key changed gets the `--v2-dur-highlight` highlight (`data-flip-far`), even if it was remounted in another
 * group or landed in the same slot (no slide then). A plain filter or sort never highlights. New elements keep their own entrance (`.v2-stagger`). Reduced motion:
 * no sliding, the highlight stays (it says where the item went).
 */
export function useFlip(ref: React.RefObject<HTMLElement | null>, attr: string) {
  const prev = React.useRef<{ items: Map<string, FlipItem>; width: number }>({ items: new Map(), width: 0 });
  const slides = React.useRef(new Map<string, Slide>());
  const timers = React.useRef(new Map<string, number>());

  useIsoLayoutEffect(() => {
    const root = ref.current;
    if (!root) return;

    // Offsets the running slides draw right now; finished ones are forgotten.
    const inFlight = new Map<string, Offset>();
    for (const [id, s] of slides.current) {
      const t = s.anim.playState === "running" ? s.anim.effect?.getComputedTiming().progress : null;
      if (t == null) slides.current.delete(id);
      else inFlight.set(id, slideOffset(s.from, t));
    }

    const r = root.getBoundingClientRect();
    const items = new Map<string, FlipItem>();
    const els = new Map<string, HTMLElement>();
    root.querySelectorAll<HTMLElement>(`[${attr}]`).forEach((el) => {
      const id = el.getAttribute(attr);
      if (!id) return;
      const b = el.getBoundingClientRect();
      // Layout position: take away the offset of our own slide when it is running on this very element.
      const s = slides.current.get(id);
      const off = s && s.el === el ? inFlight.get(id) : undefined;
      items.set(id, {
        x: b.left - r.left + root.scrollLeft - (off?.dx ?? 0),
        y: b.top - r.top + root.scrollTop - (off?.dy ?? 0),
        w: b.width,
        h: b.height,
        group: el.getAttribute("data-flip-group"),
      });
      els.set(id, el);
    });

    const vh = window.innerHeight || document.documentElement.clientHeight;
    const viewport = { top: root.scrollTop - r.top, bottom: root.scrollTop - r.top + vh };
    const widthChanged = prev.current.width !== 0 && Math.abs(prev.current.width - r.width) > 1;
    const moves = flipMoves(prev.current.items, items, { widthChanged, inFlight, viewport });
    prev.current = { items, width: r.width };
    if (!moves.length) return;

    const css = getComputedStyle(root);
    const reduce = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    const duration = tokenMs(css.getPropertyValue("--v2-dur-slow"), 320);
    const easing = css.getPropertyValue("--v2-ease-spring").trim() || "cubic-bezier(.16, 1, .3, 1)"; // --v2-ease-spring when the token is unreadable
    const highlightMs = tokenMs(css.getPropertyValue("--v2-dur-highlight"), 2000);
    for (const m of moves) {
      const el = els.get(m.id);
      if (!el) continue;
      if (m.moved) {
        slides.current.get(m.id)?.anim.cancel(); // the new slide starts from where the old one was drawn
        slides.current.delete(m.id);
      }
      if (m.moved && m.animate && !reduce && typeof el.animate === "function") {
        const anim = el.animate([{ transform: `translate(${m.dx}px, ${m.dy}px)` }, { transform: "translate(0, 0)" }], { duration, easing });
        slides.current.set(m.id, { anim, from: { dx: m.dx, dy: m.dy }, el });
      }
      if (m.highlight) {
        window.clearTimeout(timers.current.get(m.id));
        el.removeAttribute("data-flip-far");
        void el.offsetWidth; // restart the highlight when it changes group again
        el.setAttribute("data-flip-far", "");
        timers.current.set(
          m.id,
          window.setTimeout(() => {
            el.removeAttribute("data-flip-far");
            timers.current.delete(m.id);
          }, highlightMs),
        );
      }
    }
  });

  React.useEffect(() => {
    const t = timers.current;
    return () => t.forEach((id) => window.clearTimeout(id));
  }, []);
}

"use client";

import * as React from "react";
import { flipMoves, tokenMs, type Box } from "./flip";

const useIsoLayoutEffect = typeof window !== "undefined" ? React.useLayoutEffect : React.useEffect;

/**
 * useFlip (motion spec M5/M6): after every render, elements inside `ref` that carry `attr` (e.g. "data-job") and moved
 * since the previous render slide from their old place to the new one (Web Animations, transform only, `--v2-dur-slow`
 * on `--v2-ease-spring`). An element that changed group or column (same id, now far away, even remounted) also gets a
 * 1 s highlight (`data-flip-far`). New elements keep their own entrance (`.v2-stagger`). Reduced motion: no sliding, the
 * highlight stays (it says where the item went).
 */
export function useFlip(ref: React.RefObject<HTMLElement | null>, attr: string) {
  const prev = React.useRef<{ boxes: Map<string, Box>; width: number }>({ boxes: new Map(), width: 0 });

  useIsoLayoutEffect(() => {
    const root = ref.current;
    if (!root) return;
    const r = root.getBoundingClientRect();
    const boxes = new Map<string, Box>();
    root.querySelectorAll<HTMLElement>(`[${attr}]`).forEach((el) => {
      const id = el.getAttribute(attr);
      if (!id) return;
      const b = el.getBoundingClientRect();
      boxes.set(id, { x: b.left - r.left + root.scrollLeft, y: b.top - r.top + root.scrollTop, w: b.width, h: b.height });
    });
    const moves = flipMoves(prev.current.boxes, boxes, { widthChanged: prev.current.width !== 0 && Math.abs(prev.current.width - r.width) > 1 });
    prev.current = { boxes, width: r.width };
    if (!moves.length) return;

    const css = getComputedStyle(root);
    const reduce = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    const duration = tokenMs(css.getPropertyValue("--v2-dur-slow"), 320);
    const easing = css.getPropertyValue("--v2-ease-spring").trim() || "cubic-bezier(.16, 1, .3, 1)"; // --v2-ease-spring when the token is unreadable
    for (const m of moves) {
      const el = root.querySelector<HTMLElement>(`[${attr}="${CSS.escape(m.id)}"]`);
      if (!el) continue;
      if (!reduce && typeof el.animate === "function") {
        el.animate([{ transform: `translate(${m.dx}px, ${m.dy}px)` }, { transform: "translate(0, 0)" }], { duration, easing, composite: "add" });
      }
      if (m.far) {
        el.removeAttribute("data-flip-far");
        void el.offsetWidth; // restart the highlight when it moves again
        el.setAttribute("data-flip-far", "");
        window.setTimeout(() => el.removeAttribute("data-flip-far"), tokenMs(css.getPropertyValue("--v2-dur-highlight"), 2000));
      }
    }
  });
}

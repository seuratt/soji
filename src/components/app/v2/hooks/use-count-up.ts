"use client";

import { useEffect, useRef, useState } from "react";
import { countUpValue } from "./count-up";

/**
 * Counts a number up to `value` (APP-503, PLANO_REDESIGN_UX_UI.md §4.6): on first mount from 0, and from the previous
 * value whenever it changes. 600 ms ease-out by default. With prefers-reduced-motion the final value is returned at once.
 * Returns the formatted string (`format`, default rounding) so the caller renders it inside a `.num` element.
 */
export function useCountUp(
  value: number,
  { duration = 600, format = (n: number) => String(Math.round(n)) }: { duration?: number; format?: (n: number) => string } = {},
): string {
  const instant = prefersReducedMotion() || duration <= 0;
  const [shown, setShown] = useState(() => (instant ? value : 0));
  const fromRef = useRef(shown);

  useEffect(() => {
    if (instant) {
      fromRef.current = value;
      return;
    }
    const from = fromRef.current;
    const start = performance.now();
    let frame = 0;
    const tick = (now: number) => {
      const v = countUpValue(from, value, now - start, duration);
      setShown(v);
      if (v !== value) frame = requestAnimationFrame(tick);
      else fromRef.current = value;
    };
    frame = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(frame);
      fromRef.current = value;
    };
  }, [value, duration, instant]);

  return format(instant ? value : shown);
}

function prefersReducedMotion(): boolean {
  return typeof window !== "undefined" && typeof window.matchMedia === "function" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

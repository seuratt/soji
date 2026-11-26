"use client";

import { useEffect, useRef, useState } from "react";
import { countUpValue, initialCountUp, shouldCountUp } from "./count-up";

/**
 * Animates a number when it changes (APP-503, PLANO_REDESIGN_UX_UI.md §4.6).
 * - First paint (server and hydration) shows `value` already: nothing counts on mount.
 * - When `value` changes after mount, it counts from the number currently on screen to the new one (600 ms ease-out).
 *   A change in the middle of a count restarts from wherever the count was.
 * - Reduced motion: jumps straight to the new value.
 * StrictMode-safe: `shownRef` always holds what is on screen, so the double mount effect sees displayed === target and
 * does nothing; the cleanup only cancels the frame.
 * Returns the formatted string (`format`, default rounding); the caller renders it inside a `.num` element.
 */
export function useCountUp(
  value: number,
  { duration = 600, format = (n: number) => String(Math.round(n)) }: { duration?: number; format?: (n: number) => string } = {},
): string {
  const [shown, setShown] = useState(() => initialCountUp(value));
  const shownRef = useRef(shown);

  useEffect(() => {
    const from = shownRef.current;
    if (!shouldCountUp(from, value, { reducedMotion: prefersReducedMotion(), duration })) {
      if (from !== value) {
        // Reduced motion (or zero duration): jump on the next frame, never synchronously inside the effect.
        const f = requestAnimationFrame(() => {
          shownRef.current = value;
          setShown(value);
        });
        return () => cancelAnimationFrame(f);
      }
      return;
    }
    const start = performance.now();
    let frame = 0;
    const tick = (now: number) => {
      const v = countUpValue(from, value, now - start, duration);
      shownRef.current = v;
      setShown(v);
      if (v !== value) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [value, duration]);

  return format(shown);
}

function prefersReducedMotion(): boolean {
  return typeof window !== "undefined" && typeof window.matchMedia === "function" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

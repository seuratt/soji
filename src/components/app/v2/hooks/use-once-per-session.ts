"use client";

import * as React from "react";
import { claimOnce, sessionStore } from "./once-per-session";

const noop = () => () => {};
const useIsoLayoutEffect = typeof window !== "undefined" ? React.useLayoutEffect : React.useEffect;

export type OnceEntrance = "full" | "glow" | null;

/**
 * Plays an entrance the first time `key` is on screen in this session (motion spec M9).
 * - "full": the element mounted on the client (navigation, filter, more results) or scrolled into view — nothing
 *   showed its final state yet, so it may count from zero.
 * - "glow": it came with the server HTML and was already painted — only effects that do not change the value.
 * - null: seen before, reduced motion, no key, or storage unavailable.
 * The element is claimed when at least half of it is visible, so rows below the fold keep their moment for later.
 */
export function useOncePerSession<T extends Element>(ref: React.RefObject<T | null>, key: string | null | undefined): OnceEntrance {
  // false while hydrating server HTML, true for client-only mounts.
  const clientMount = React.useSyncExternalStore(noop, () => true, () => false);
  const hydratedRef = React.useRef(!clientMount);
  const [entrance, setEntrance] = React.useState<OnceEntrance>(null);

  useIsoLayoutEffect(() => {
    const el = ref.current;
    if (!el || !key) return;
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
    const play = (painted: boolean) => {
      if (claimOnce(sessionStore(), key)) setEntrance(painted ? "glow" : "full");
    };
    const r = el.getBoundingClientRect();
    const visible = r.bottom > 0 && r.top < window.innerHeight && r.height > 0;
    if (visible) {
      play(hydratedRef.current);
      return;
    }
    if (typeof IntersectionObserver === "undefined") return;
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          io.disconnect();
          play(false);
        }
      },
      { threshold: 0.5 },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [ref, key]);

  return entrance;
}

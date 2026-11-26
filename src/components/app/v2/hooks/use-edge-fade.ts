"use client";

import * as React from "react";
import { fadeFor, type Fade } from "../ui/sliding-indicator";

/**
 * Edge fade for any horizontal scroller (APP-518, extracted from the Segmented, APP-516 M7): returns "start" | "end" |
 * "both" | undefined for `data-fade`, following scroll and size changes. Put `className="v2-edge-fade"` and
 * `data-fade={fade}` on the scroller; the CSS mask (40 px, `EDGE_FADE`) is the same as the Segmented's.
 */
export function useEdgeFade(ref: React.RefObject<HTMLElement | null>, key?: unknown): Fade {
  const [fade, setFade] = React.useState<Fade>(undefined);
  React.useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const update = () => setFade(fadeFor(el.scrollLeft, el.clientWidth, el.scrollWidth));
    update();
    el.addEventListener("scroll", update, { passive: true });
    let ro: ResizeObserver | undefined;
    if (typeof ResizeObserver !== "undefined") {
      ro = new ResizeObserver(update);
      ro.observe(el);
    }
    return () => {
      el.removeEventListener("scroll", update);
      ro?.disconnect();
    };
  }, [ref, key]);
  return fade;
}

"use client";

import { useEffect, useState } from "react";

/** A thin bar under the top bar that shows how far down the text the reader is. Decorative: the real progress is the step stepper. */
export function ReadingProgress({ targetSelector = "article" }: { targetSelector?: string }) {
  const [pct, setPct] = useState(0);
  useEffect(() => {
    const el = document.querySelector(targetSelector);
    if (!el) return;
    const update = () => {
      const r = el.getBoundingClientRect();
      const total = r.height - window.innerHeight * 0.5;
      setPct(Math.max(0, Math.min(100, total <= 0 ? 100 : Math.round((-r.top / total) * 100))));
    };
    update();
    window.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update);
    return () => {
      window.removeEventListener("scroll", update);
      window.removeEventListener("resize", update);
    };
  }, [targetSelector]);
  return (
    <div aria-hidden className="fixed inset-x-0 top-16 z-30 h-1 bg-transparent">
      <div className="h-full bg-accent transition-[width] duration-150 motion-reduce:transition-none" style={{ width: `${pct}%` }} />
    </div>
  );
}

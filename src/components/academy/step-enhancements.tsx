"use client";

import { useEffect } from "react";
import { useRouter } from "@/i18n/navigation";

/**
 * Small behaviours of a study step, with no markup of their own:
 * - moves focus to the heading when the step opens (screen readers and keyboard users start at the top);
 * - ← and → go to the previous / next step (→ only when the step is already done or the reader is a guest);
 * - remembers how far the reader got and scrolls back there on return (stored in this browser only).
 */
export function StepEnhancements({ stepKey, prevHref, nextHref, restore }: { stepKey: string; prevHref: string | null; nextHref: string | null; restore: boolean }) {
  const router = useRouter();

  useEffect(() => {
    document.querySelector<HTMLElement>("[data-step-heading]")?.focus({ preventScroll: true });
  }, [stepKey]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
      const t = e.target as HTMLElement | null;
      if (t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName))) return;
      if (document.querySelector('[role="dialog"]')) return;
      if (e.key === "ArrowLeft" && prevHref) router.push(prevHref);
      else if (e.key === "ArrowRight" && nextHref) router.push(nextHref);
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [prevHref, nextHref, router]);

  useEffect(() => {
    if (!restore) return;
    const key = `acad_scroll:${stepKey}`;
    try {
      const saved = Number(localStorage.getItem(key));
      if (saved > 200) window.scrollTo({ top: saved });
    } catch {}
    let t: ReturnType<typeof setTimeout> | undefined;
    const onScroll = () => {
      clearTimeout(t);
      t = setTimeout(() => {
        try { localStorage.setItem(key, String(Math.round(window.scrollY))); } catch {}
      }, 300);
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      clearTimeout(t);
      window.removeEventListener("scroll", onScroll);
    };
  }, [stepKey, restore]);

  return null;
}

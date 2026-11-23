"use client";

import { useEffect, useRef } from "react";
import { usePathname as useRawPathname } from "next/navigation";

const LANDING_KEY = "soji-landing";

/**
 * Sends one anonymous page-view count per navigation (see lib/page-hit.ts for what is and is not stored).
 * The landing referrer and utm_medium are remembered for the browser session so later pages keep the same source.
 */
export function PageHitBeacon() {
  const pathname = useRawPathname();
  const last = useRef<string | null>(null);

  useEffect(() => {
    if (!pathname || last.current === pathname) return;
    last.current = pathname;
    if (navigator.webdriver) return;

    let landing: { ref: string; utm: string } = { ref: "", utm: "" };
    try {
      const stored = window.sessionStorage.getItem(LANDING_KEY);
      if (stored) landing = JSON.parse(stored);
      else {
        const ref = document.referrer && new URL(document.referrer).host !== window.location.host ? document.referrer : "";
        landing = { ref, utm: new URLSearchParams(window.location.search).get("utm_medium") ?? "" };
        window.sessionStorage.setItem(LANDING_KEY, JSON.stringify(landing));
      }
    } catch {
      /* storage unavailable: the visit counts as direct */
    }

    const payload = JSON.stringify({ path: pathname, ref: landing.ref, utm: landing.utm });
    if (!navigator.sendBeacon?.("/api/hit", new Blob([payload], { type: "text/plain" }))) {
      void fetch("/api/hit", { method: "POST", body: payload, keepalive: true }).catch(() => {});
    }
  }, [pathname]);

  return null;
}

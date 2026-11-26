"use client";

import { useEffect, useRef } from "react";
import { usePathname as useRawPathname } from "next/navigation";

const LANDING_KEY = "soji-landing";

/**
 * Sends one anonymous page-view count per navigation (see lib/page-hit.ts for what is and is not stored).
 * The landing referrer and utm_medium/utm_source are remembered for the browser session so later pages keep the same source.
 * The landing hit alone also carries utm_campaign/utm_content, counted once per tagged link (see campaignEventPath).
 */
export function PageHitBeacon() {
  const pathname = useRawPathname();
  const last = useRef<string | null>(null);

  useEffect(() => {
    if (!pathname || last.current === pathname) return;
    last.current = pathname;
    if (navigator.webdriver) return;

    let landing: { ref: string; utm: string; src?: string } = { ref: "", utm: "" };
    let campaign: { cmp: string; cnt: string } | null = null;
    try {
      const stored = window.sessionStorage.getItem(LANDING_KEY);
      if (stored) landing = JSON.parse(stored);
      else {
        const ref = document.referrer && new URL(document.referrer).host !== window.location.host ? document.referrer : "";
        const q = new URLSearchParams(window.location.search);
        landing = { ref, utm: q.get("utm_medium") ?? "", src: q.get("utm_source") ?? "" };
        if (q.get("utm_campaign")) campaign = { cmp: q.get("utm_campaign") ?? "", cnt: q.get("utm_content") ?? "" };
        window.sessionStorage.setItem(LANDING_KEY, JSON.stringify(landing));
      }
    } catch {
      /* storage unavailable: the visit counts as direct */
    }

    const payload = JSON.stringify({ path: pathname, ref: landing.ref, utm: landing.utm, src: (landing.src ?? "").slice(0, 40), ...(campaign ? { cmp: campaign.cmp.slice(0, 80), cnt: campaign.cnt.slice(0, 80) } : {}) });
    if (!navigator.sendBeacon?.("/api/hit", new Blob([payload], { type: "text/plain" }))) {
      void fetch("/api/hit", { method: "POST", body: payload, keepalive: true }).catch(() => {});
    }
  }, [pathname]);

  return null;
}

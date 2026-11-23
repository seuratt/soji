"use client";

import { smoothTo } from "@/components/cv-offer";
import { track } from "@/lib/track";

/** In-page link that scrolls smoothly and highlights its target once (no loop), e.g. "See the fix ↑" to a problem card. */
export function JumpLink({ href, children, className = "", event }: { href: string; children: React.ReactNode; className?: string; event?: string }) {
  return (
    <a
      href={href}
      onClick={(e) => {
        if (event) track(event, { to: href });
        smoothTo(e, href);
        const el = document.getElementById(href.slice(1));
        if (!el) return;
        el.classList.remove("cv-flash");
        // restart the one-off highlight
        void el.offsetWidth;
        el.classList.add("cv-flash");
      }}
      className={className}
    >
      {children}
    </a>
  );
}

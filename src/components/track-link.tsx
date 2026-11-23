"use client";

import type { ComponentProps } from "react";
import { Link } from "@/i18n/navigation";
import { rememberApplyClick } from "@/lib/apply-pending";
import { track } from "@/lib/track";

/** Internal link that reports a GA4 event when clicked. */
export function TrackLink({
  event,
  eventParams,
  onClick,
  ...props
}: ComponentProps<typeof Link> & { event: string; eventParams?: Record<string, string | number | boolean | undefined> }) {
  return (
    <Link
      {...props}
      onClick={(e) => {
        track(event, eventParams);
        if (event === "apply_click") {
          const slug = String(eventParams?.job_slug ?? "");
          if (slug) rememberApplyClick(slug, String(eventParams?.title ?? slug));
          try {
            window.sessionStorage.setItem("soji-apply-clicked", "1");
          } catch {
            /* ignore */
          }
        }
        onClick?.(e);
      }}
    />
  );
}

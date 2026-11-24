"use client";

import { useEffect, useState } from "react";
import { AlertTriangle, Info, X, XCircle } from "lucide-react";
import { cn } from "@/lib/utils";

const BANNER = {
  warning: { box: "border-warning/35 bg-warning-soft", icon: AlertTriangle, iconClass: "text-warning" },
  danger: { box: "border-destructive/35 bg-destructive-soft", icon: XCircle, iconClass: "text-destructive" },
  info: { box: "border-info/35 bg-info-soft", icon: Info, iconClass: "text-info" },
} as const;

/**
 * Bar at the top of a page: payment failed, trial ending, read-only mode, Market Match late (DS18).
 * With `dismissKey` it shows a close button and stays closed for this browser session (sessionStorage, best effort).
 * Payment-failed and read-only banners should not be dismissible.
 */
export function TopBanner({
  tone = "warning",
  children,
  action,
  dismissKey,
  dismissLabel = "Dismiss",
}: {
  tone?: keyof typeof BANNER;
  children: React.ReactNode;
  action?: React.ReactNode;
  dismissKey?: string;
  dismissLabel?: string;
}) {
  const [hidden, setHidden] = useState(false);
  useEffect(() => {
    if (!dismissKey) return;
    try {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- browser-only state (storage, cookie or URL) read once after mount so the first client render matches the server HTML
      if (sessionStorage.getItem(`banner:${dismissKey}`) === "1") setHidden(true);
    } catch {}
  }, [dismissKey]);
  if (hidden) return null;
  const b = BANNER[tone];
  return (
    <div role={tone === "danger" ? "alert" : "status"} className={cn("flex items-center gap-2.5 rounded-xl border px-3.5 py-2.5 text-sm", b.box)}>
      <b.icon className={cn("size-4 shrink-0", b.iconClass)} aria-hidden />
      <div className="min-w-0 flex-1">{children}</div>
      {action}
      {dismissKey && (
        <button
          type="button"
          onClick={() => {
            setHidden(true);
            try {
              sessionStorage.setItem(`banner:${dismissKey}`, "1");
            } catch {}
          }}
          className="grid size-8 place-items-center rounded-md hover:bg-black/5 dark:hover:bg-white/10"
          aria-label={dismissLabel}
        >
          <X className="size-4" />
        </button>
      )}
    </div>
  );
}

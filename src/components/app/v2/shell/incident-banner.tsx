"use client";

import * as React from "react";
import { AlertTriangle, Info, X, XCircle } from "lucide-react";
import { Button } from "@/components/app/v2/ui/button";

const ICON = { info: Info, warning: AlertTriangle, danger: XCircle } as const;

/**
 * Notice above the page content inside the v2 shell (APP-145 incident message; APP-539 M6 replaced the v1 TopBanner).
 * Tokens only: a soft strip per tone (brand / warn / danger), the text in `v2-body`, no frame, no shadow. With
 * `dismissKey` a close button (44 × 44 px) hides it for this browser session (sessionStorage, best effort).
 */
export function IncidentBanner({
  tone = "info",
  children,
  dismissKey,
  dismissLabel,
}: {
  tone?: keyof typeof ICON;
  children: React.ReactNode;
  dismissKey?: string;
  dismissLabel: string;
}) {
  const [hidden, setHidden] = React.useState(false);
  React.useEffect(() => {
    if (!dismissKey) return;
    try {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- browser-only state read once after mount so the first client render matches the server HTML
      if (sessionStorage.getItem(`banner:${dismissKey}`) === "1") setHidden(true);
    } catch {}
  }, [dismissKey]);
  if (hidden) return null;
  const Icon = ICON[tone];
  return (
    <div role={tone === "danger" ? "alert" : "status"} className="v2-incident" data-tone={tone}>
      <Icon className="v2-incident-icon" aria-hidden />
      <div className="v2-body v2-incident-text">{children}</div>
      {dismissKey && (
        <Button
          variant="icon"
          aria-label={dismissLabel}
          className="v2-incident-close"
          onClick={() => {
            setHidden(true);
            try {
              sessionStorage.setItem(`banner:${dismissKey}`, "1");
            } catch {}
          }}
        >
          <X aria-hidden />
        </Button>
      )}
    </div>
  );
}

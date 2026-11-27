"use client";

import * as React from "react";
import { useViewportDeviceClass } from "../../shell/flow-shell";

/**
 * AuthShell v2 (APP-534): the frame of the sign-in pages (login, register, forgot, reset, verify-email, invite).
 * One centred card on the page background, the SOJI mark above it, nothing else (no navigation, no upsell). The card is
 * the only frame (the page itself is the frame: allowed here, SOJI_APP_UI.md §7.9 Autenticação). Like FlowShell it
 * writes `<body data-app-w>` from the viewport width so the 44 px touch rules apply without the App shell.
 */
export function AuthShell({ children }: { children: React.ReactNode }) {
  useViewportDeviceClass();
  return (
    <div className="v2-auth" data-slot="v2-auth">
      <main id="app-main" className="v2-auth-col" tabIndex={-1}>
        <div className="v2-auth-brand">
          <span className="v2-flow-mark" aria-hidden="true">
            S
          </span>
          <span className="v2-flow-brand">SOJI</span>
        </div>
        <div className="v2-auth-card">{children}</div>
      </main>
    </div>
  );
}

/** Title + one-line intro at the top of the card. */
export function AuthHeading({ title, intro }: { title: React.ReactNode; intro?: React.ReactNode }) {
  return (
    <header className="v2-auth-head">
      <h1 className="v2-title">{title}</h1>
      {intro ? <p className="v2-meta v2-auth-intro">{intro}</p> : null}
    </header>
  );
}

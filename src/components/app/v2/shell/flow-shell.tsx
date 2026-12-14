"use client";

import { BrandMark } from "@/components/app/v2/ui/brand-mark";
import * as React from "react";
import { appWidthFor } from "../hooks/use-app-width";

/**
 * FlowShell v2 (APP-533): full-screen flows without the sidebar (onboarding; later sign-in, APP-534).
 *
 * - Top bar: the SOJI mark, an optional `end` slot (e.g. "Sair") and, under it, the progress in segments.
 * - Content column 560 px, centred; the fixed bottom bar is aligned with it and respects the safe area.
 * - Like the App shell, it writes the device class on `<body data-app-w>` (the 44 px touch rules and portalled layers
 *   read it), here from the viewport width, and removes it when the flow unmounts.
 * - `progress`: `role="progressbar"` with `aria-valuenow/max` and a text value ("Passo 2 de 5"); the filled segments grow
 *   with `--v2-dur-base` (still under reduced motion).
 */
export function FlowShell({
  end,
  progress,
  footer,
  children,
}: {
  end?: React.ReactNode;
  progress?: { step: number; total: number; label: string; valueText: string };
  footer?: React.ReactNode;
  children: React.ReactNode;
}) {
  useViewportDeviceClass();
  return (
    <div className="v2-flow" data-slot="v2-flow">
      <header className="v2-flow-top">
        <div className="v2-flow-col v2-flow-topbar">
          <span className="v2-flow-mark" aria-hidden="true">
            <BrandMark />
          </span>
          <span className="v2-flow-brand">SOJI</span>
          {end ? <span className="v2-flow-end">{end}</span> : null}
        </div>
        {progress ? (
          <div className="v2-flow-col">
            <div
              className="v2-flow-progress"
              style={{ "--v2-flow-n": progress.total } as React.CSSProperties}
              role="progressbar"
              aria-label={progress.label}
              aria-valuemin={1}
              aria-valuemax={progress.total}
              aria-valuenow={progress.step}
              aria-valuetext={progress.valueText}
            >
              {Array.from({ length: progress.total }, (_, i) => (
                <span key={i} className="v2-flow-seg" data-on={i < progress.step ? "" : undefined} />
              ))}
            </div>
          </div>
        ) : null}
      </header>
      <main id="app-main" className="v2-flow-col v2-flow-main" tabIndex={-1}>
        {children}
      </main>
      {footer ? (
        <footer className="v2-flow-bar">
          <div className="v2-flow-col v2-flow-bar-row">{footer}</div>
        </footer>
      ) : null}
    </div>
  );
}

/** Writes `<body data-app-w>` from the viewport width (flows outside the App shell: onboarding, sign-in pages). */
export function useViewportDeviceClass() {
  React.useLayoutEffect(() => {
    const body = document.body;
    const write = () => {
      const cls = appWidthFor(window.innerWidth);
      if (body.dataset.appW !== cls) body.dataset.appW = cls;
    };
    write();
    window.addEventListener("resize", write);
    return () => {
      window.removeEventListener("resize", write);
      delete body.dataset.appW;
    };
  }, []);
}

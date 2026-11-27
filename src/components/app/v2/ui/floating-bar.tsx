"use client";

import * as React from "react";
import { cn } from "@/lib/utils";
import { useLayerOpen } from "./toast";

/**
 * FloatingBar v2 (APP-518, PLANO_REDESIGN_UX_UI.md §8 F4): a small inverted bar (fg background, bg text, radius 14) for a
 * selection the page is building, e.g. "2 de 3 selecionadas · Limpar · Comparar" in Vagas.
 *
 * - **Sticky, not fixed:** it sits at the end of the content it belongs to and sticks to the bottom of the screen while
 *   that content scrolls. When the content ends, the bar ends with it, so it never covers the last row (no spacer).
 * - **Above the shell:** 24 px from the bottom on desktop; on phones and tablets above the bottom bar and the floating +
 *   (`data-app-fab`), with the safe area.
 * - **Hidden while a layer is open** (Sheet, Dialog, AlertDialog): `inert` and invisible, so it is not read or tabbed to.
 * - Enters with translateY 20 → 0 in `--v2-dur-base`; with reduced motion it just appears.
 * - A `role="region"` with `label`, so screen readers can find it; announce changes with your own live text inside.
 * - **Toasts sit above it:** while visible it writes its height on `<body data-app-fbar>` (read by `useAppFloatingBar`),
 *   and the v2 Toaster lifts its bottom offset by that height.
 *
 * Render it only while there is a selection (`open`), as the last child of the list's container.
 */
export type FloatingBarProps = {
  open: boolean;
  /** Accessible name of the region ("Vagas para comparar"). */
  label: string;
  children: React.ReactNode;
  className?: string;
};

export function FloatingBar({ open, label, children, className }: FloatingBarProps) {
  const layer = useLayerOpen();
  const ref = React.useRef<HTMLDivElement>(null);
  const visible = open && !layer;
  React.useEffect(() => {
    const el = ref.current;
    if (!visible || !el) return;
    const write = () => {
      const h = Math.ceil(el.getBoundingClientRect().height);
      document.body.dataset.appFbar = String(h);
      // Read by html's scroll-padding-bottom, so a focused row is never scrolled under the bar (APP-537, WCAG 2.4.11).
      document.documentElement.style.setProperty("--v2-fbar-h", `${h}px`);
    };
    write();
    const ro = new ResizeObserver(write);
    ro.observe(el);
    return () => {
      ro.disconnect();
      delete document.body.dataset.appFbar;
      document.documentElement.style.removeProperty("--v2-fbar-h");
    };
  }, [visible]);
  if (!open) return null;
  return (
    <div className="v2-fbar-wrap" data-slot="v2-floating-bar">
      <div ref={ref} role="region" aria-label={label} className={cn("v2-fbar", className)} data-hidden={layer ? "" : undefined} inert={layer || undefined}>
        {children}
      </div>
    </div>
  );
}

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
  if (!open) return null;
  return (
    <div className="v2-fbar-wrap" data-slot="v2-floating-bar">
      <div role="region" aria-label={label} className={cn("v2-fbar", className)} data-hidden={layer ? "" : undefined} inert={layer || undefined}>
        {children}
      </div>
    </div>
  );
}

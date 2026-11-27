"use client";

import * as React from "react";
import { Dialog as SheetPrimitive } from "radix-ui";
import { X } from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "./button";
import { useLayersCopy } from "../hooks/use-layers-copy";
import { returnFocus } from "../hooks/focus-return";
import { withToastGuard } from "../hooks/toast-layer";

/**
 * Sheet v2 (PLANO_REDESIGN_UX_UI.md §4.7, APP-507): the side panel for an object (job, application, platform).
 *
 * - Desktop (≥ 900 px of App width): 560 px on the right, slides in on X (`--v2-dur-slow`, ease-out) and out in
 *   `--v2-dur-exit` (ease-in). Below 900 px: full screen, slides up from the bottom.
 * - Scrim click and Esc close; focus is trapped. On open, focus goes to the title (`tabIndex=-1`), not to the first
 *   button; on close Radix returns it to the element that had it before (the trigger or the row).
 * - Header (title, meta, chips, close), scrolling body, fixed footer with the safe-area inset.
 * - Open it from the URL with `useUrlLayer` so the browser back button closes it.
 */
export const Sheet = SheetPrimitive.Root;
export const SheetTrigger = SheetPrimitive.Trigger;
export const SheetClose = SheetPrimitive.Close;

export function SheetContent({
  className,
  children,
  size = "default",
  onOpenAutoFocus,
  onCloseAutoFocus,
  onInteractOutside,
  onFocusOutside,
  ...props
}: React.ComponentProps<typeof SheetPrimitive.Content> & {
  /** `wide` (APP-532 D): up to 1160 px, for an editor with a live preview beside it. Full screen below 900 px either way. */
  size?: "default" | "wide";
}) {
  const ref = React.useRef<HTMLDivElement>(null);
  const returnTo = React.useRef<HTMLElement | null>(null);
  return (
    <SheetPrimitive.Portal>
      <SheetPrimitive.Overlay className="v2-scrim" />
      <SheetPrimitive.Content
        ref={ref}
        className={cn("v2-sheet", size === "wide" && "v2-sheet--wide", className)}
        aria-modal="true"
        // A pending "Desfazer" toast stays usable above the layer (APP-513 QA F2).
        onInteractOutside={withToastGuard(onInteractOutside)}
        onFocusOutside={withToastGuard(onFocusOutside)}
        onOpenAutoFocus={(e) => {
          returnTo.current = document.activeElement as HTMLElement | null;
          onOpenAutoFocus?.(e);
          if (e.defaultPrevented) return;
          const target = ref.current?.querySelector<HTMLElement>("[data-v2-autofocus], .v2-layer-title");
          if (target) {
            e.preventDefault();
            target.focus({ preventScroll: true });
          }
        }}
        onCloseAutoFocus={(e) => {
          onCloseAutoFocus?.(e);
          if (e.defaultPrevented) return;
          // The trigger may be gone (deleted row, closed menu): fall back to the page main/h1 instead of <body>.
          e.preventDefault();
          returnFocus(returnTo.current);
        }}
        {...props}
      >
        {children}
      </SheetPrimitive.Content>
    </SheetPrimitive.Portal>
  );
}

export function SheetHeader({ className, children, closeLabel }: { className?: string; children: React.ReactNode; closeLabel?: string }) {
  const c = useLayersCopy();
  return (
    <div className={cn("v2-sheet-h", className)}>
      <div className="v2-sheet-h-main">{children}</div>
      <SheetPrimitive.Close asChild>
        <Button variant="icon" aria-label={closeLabel ?? c.close}>
          <X aria-hidden="true" />
        </Button>
      </SheetPrimitive.Close>
    </div>
  );
}

export function SheetTitle({ className, ...props }: React.ComponentProps<typeof SheetPrimitive.Title>) {
  return <SheetPrimitive.Title tabIndex={-1} className={cn("v2-layer-title v2-sheet-title", className)} {...props} />;
}

export function SheetDescription({ className, ...props }: React.ComponentProps<typeof SheetPrimitive.Description>) {
  return <SheetPrimitive.Description className={cn("v2-meta v2-sheet-desc", className)} {...props} />;
}

/** Scrolling body. Focusable (`tabIndex=0`) so keyboard users can scroll it even when it holds only text (axe `scrollable-region-focusable`). */
export function SheetBody({ className, ...props }: React.ComponentProps<"div">) {
  return <div tabIndex={0} className={cn("v2-sheet-b", className)} {...props} />;
}

export function SheetFooter({ className, ...props }: React.ComponentProps<"div">) {
  return <div className={cn("v2-sheet-f", className)} {...props} />;
}

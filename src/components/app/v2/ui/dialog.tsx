"use client";

import * as React from "react";
import { Dialog as DialogPrimitive } from "radix-ui";
import { X } from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "./button";
import { useLayersCopy } from "../hooks/use-layers-copy";
import { returnFocus } from "../hooks/focus-return";
import { withToastGuard } from "../hooks/toast-layer";

/**
 * Dialog v2 (PLANO_REDESIGN_UX_UI.md §4.7, APP-507): a short task (Registar, compare jobs, edit a goal).
 *
 * - Desktop: centred, 460 px (or `wide` 860 px), scale .97 → 1 + fade in `--v2-dur-base`.
 * - Below 900 px: bottom sheet with a 36 × 4 handle, radius 20, `max-height: 90%`, slides up.
 * - Same focus rules as the Sheet: focus to the title (or to an element marked `data-v2-autofocus`), trapped, returned on close.
 * - `initialFocus="field"` (APP-526): a dialog with a single field opens with the cursor in the element marked
 *   `data-v2-autofocus` (falls back to the title). Default `"title"`.
 */
export type DialogInitialFocus = "title" | "field";

/** Where a dialog puts focus when it opens (pure, testable). */
export function dialogFocusTarget(root: ParentNode | null | undefined, initialFocus: DialogInitialFocus = "title"): HTMLElement | null {
  if (!root) return null;
  if (initialFocus === "field") return root.querySelector<HTMLElement>("[data-v2-autofocus]") ?? root.querySelector<HTMLElement>(".v2-layer-title");
  return root.querySelector<HTMLElement>("[data-v2-autofocus], .v2-layer-title");
}
export const Dialog = DialogPrimitive.Root;
export const DialogTrigger = DialogPrimitive.Trigger;
export const DialogClose = DialogPrimitive.Close;

export function DialogContent({
  className,
  children,
  wide,
  initialFocus = "title",
  onOpenAutoFocus,
  onCloseAutoFocus,
  onInteractOutside,
  onFocusOutside,
  blurBackdrop,
  ...props
}: React.ComponentProps<typeof DialogPrimitive.Content> & { wide?: boolean; initialFocus?: DialogInitialFocus; /** Blurs the page behind the scrim (a pitch over content the person will see after closing). */ blurBackdrop?: boolean }) {
  const ref = React.useRef<HTMLDivElement>(null);
  const returnTo = React.useRef<HTMLElement | null>(null);
  return (
    <DialogPrimitive.Portal>
      <DialogPrimitive.Overlay className={cn("v2-scrim v2-scrim--dialog", blurBackdrop && "v2-scrim--blur")} />
      <DialogPrimitive.Content
        ref={ref}
        className={cn("v2-dialog", wide && "v2-dialog--wide", className)}
        aria-modal="true"
        // A pending "Desfazer" toast stays usable above the layer (APP-513 QA F2).
        onInteractOutside={withToastGuard(onInteractOutside)}
        onFocusOutside={withToastGuard(onFocusOutside)}
        onOpenAutoFocus={(e) => {
          returnTo.current = document.activeElement as HTMLElement | null;
          onOpenAutoFocus?.(e);
          if (e.defaultPrevented) return;
          const target = dialogFocusTarget(ref.current, initialFocus);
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
        <span className="v2-dialog-handle" aria-hidden="true" />
        {children}
      </DialogPrimitive.Content>
    </DialogPrimitive.Portal>
  );
}

export function DialogHeader({ className, children, closeLabel, hideClose }: { className?: string; children: React.ReactNode; closeLabel?: string; hideClose?: boolean }) {
  const c = useLayersCopy();
  return (
    <div className={cn("v2-dialog-h", className)}>
      <div className="v2-dialog-h-main">{children}</div>
      {!hideClose && (
        <DialogPrimitive.Close asChild>
          <Button variant="icon" aria-label={closeLabel ?? c.close}>
            <X aria-hidden="true" />
          </Button>
        </DialogPrimitive.Close>
      )}
    </div>
  );
}

export function DialogTitle({ className, ...props }: React.ComponentProps<typeof DialogPrimitive.Title>) {
  return <DialogPrimitive.Title tabIndex={-1} className={cn("v2-layer-title v2-dialog-title", className)} {...props} />;
}

export function DialogDescription({ className, ...props }: React.ComponentProps<typeof DialogPrimitive.Description>) {
  return <DialogPrimitive.Description className={cn("v2-body v2-dialog-desc", className)} {...props} />;
}

export function DialogFooter({ className, ...props }: React.ComponentProps<"div">) {
  return <div className={cn("v2-dialog-f", className)} {...props} />;
}

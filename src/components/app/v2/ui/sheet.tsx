"use client";

import * as React from "react";
import { Dialog as SheetPrimitive } from "radix-ui";
import { X } from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "./button";
import { useLayersCopy } from "../hooks/use-layers-copy";
import { returnFocus } from "../hooks/focus-return";
import { withToastGuard } from "../hooks/toast-layer";
import { tokenMs } from "../hooks/flip";
import { SHEET_DRAG_SLOP, sheetDragDecision, sheetScrimOpacity } from "./sheet-drag";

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
  dock = false,
  onOpenAutoFocus,
  onCloseAutoFocus,
  onInteractOutside,
  onFocusOutside,
  ...props
}: React.ComponentProps<typeof SheetPrimitive.Content> & {
  /** `wide` (APP-532 D): up to 1160 px, for an editor with a live preview beside it. Full screen below 900 px either way. */
  size?: "default" | "wide";
  /**
   * App v3 list + detail (2026-12-13): the panel sits beside the list (no scrim, not modal, the page keeps working).
   * The Root must be `modal={false}` too. Clicks and focus outside keep it open; Esc and the close button close it.
   * The panel makes room for itself on the page with `useDockSpace(open)` (hooks/use-v3).
   */
  dock?: boolean;
}) {
  const ref = React.useRef<HTMLDivElement>(null);
  const returnTo = React.useRef<HTMLElement | null>(null);
  const keepOpen = (e: Event) => e.preventDefault();
  return (
    <SheetPrimitive.Portal>
      {!dock && <SheetPrimitive.Overlay className="v2-scrim" />}
      <SheetPrimitive.Content
        ref={ref}
        className={cn("v2-sheet", size === "wide" && "v2-sheet--wide", dock && "v2-sheet--dock", className)}
        aria-modal={dock ? undefined : "true"}
        // A pending "Desfazer" toast stays usable above the layer (APP-513 QA F2).
        onInteractOutside={dock ? keepOpen : withToastGuard(onInteractOutside)}
        onFocusOutside={dock ? keepOpen : withToastGuard(onFocusOutside)}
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
  const closeRef = React.useRef<HTMLButtonElement>(null);
  const drag = useSheetDrag(closeRef);
  return (
    <div className={cn("v2-sheet-h", className)} {...drag}>
      <div className="v2-sheet-h-main">{children}</div>
      <SheetPrimitive.Close asChild>
        <Button ref={closeRef} variant="icon" aria-label={closeLabel ?? c.close}>
          <X aria-hidden="true" />
        </Button>
      </SheetPrimitive.Close>
    </div>
  );
}

/**
 * Motion M14: on a phone or tablet (full-screen sheet), the header drags the sheet down with the finger; on release it
 * closes (a third of the height, or a flick) or springs back; the scrim fades with the drag. Touch and pen only; buttons and links in the header keep
 * their taps. The close itself is the header's close button, so focus return and the URL layer behave as usual.
 * Reduced motion: the drag still follows the finger (it is a control), without the spring back.
 */
function useSheetDrag(closeRef: React.RefObject<HTMLButtonElement | null>) {
  const start = React.useRef<{ y: number; t: number; id: number; el: HTMLElement; scrim: HTMLElement | null } | null>(null);
  const dy = React.useRef(0);
  const onPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType === "mouse" || (e.target as Element).closest("button, a, input, textarea, select, [role=button]")) return;
    const sheet = e.currentTarget.closest<HTMLElement>(".v2-sheet");
    const w = e.currentTarget.closest<HTMLElement>(".soji-app")?.dataset.appW;
    if (!sheet || (w !== "narrow" && w !== "compact")) return;
    // The scrim is the sheet's sibling in the portal (Overlay then Content).
    const scrim = sheet.parentElement?.querySelector<HTMLElement>(":scope > .v2-scrim") ?? null;
    start.current = { y: e.clientY, t: performance.now(), id: e.pointerId, el: sheet, scrim };
    dy.current = 0;
    e.currentTarget.setPointerCapture?.(e.pointerId);
  };
  const onPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const s = start.current;
    if (!s || e.pointerId !== s.id) return;
    dy.current = Math.max(0, e.clientY - s.y);
    if (dy.current < SHEET_DRAG_SLOP) return;
    s.el.style.transition = "none";
    s.el.style.transform = `translateY(${dy.current}px)`;
    if (s.scrim) {
      s.scrim.style.transition = "none";
      s.scrim.style.opacity = String(sheetScrimOpacity(dy.current, s.el.offsetHeight));
    }
  };
  const end = (e: React.PointerEvent<HTMLDivElement>) => {
    const s = start.current;
    if (!s || e.pointerId !== s.id) return;
    start.current = null;
    const decision = sheetDragDecision(dy.current, performance.now() - s.t, s.el.offsetHeight);
    if (decision === "tap") return;
    const reduce = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    const css = getComputedStyle(s.el);
    if (decision === "close") {
      s.el.style.transition = reduce ? "none" : "transform var(--v2-dur-exit) var(--v2-ease-in)";
      s.el.style.transform = "translateY(100%)";
      if (s.scrim) {
        s.scrim.style.transition = reduce ? "none" : "opacity var(--v2-dur-exit) var(--v2-ease-in)";
        s.scrim.style.opacity = "0";
      }
      window.setTimeout(() => closeRef.current?.click(), reduce ? 0 : tokenMs(css.getPropertyValue("--v2-dur-exit"), 200));
      return;
    }
    // Spring back, then hand the sheet and scrim back to the stylesheet (no inline transition left behind, so the
    // sheet's own exit animation and later drags start clean).
    const els = [s.el, s.scrim].filter((x): x is HTMLElement => !!x);
    s.el.style.transition = reduce ? "none" : "transform var(--v2-dur-base) var(--v2-ease-spring)";
    if (s.scrim) s.scrim.style.transition = reduce ? "none" : "opacity var(--v2-dur-base) var(--v2-ease-spring)";
    s.el.style.transform = "";
    if (s.scrim) s.scrim.style.opacity = "";
    const clear = () => els.forEach((x) => x.style.removeProperty("transition"));
    if (reduce) clear();
    else window.setTimeout(clear, tokenMs(css.getPropertyValue("--v2-dur-base"), 200));
  };
  return { onPointerDown, onPointerMove, onPointerUp: end, onPointerCancel: end };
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

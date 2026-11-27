"use client";

import * as React from "react";
import { Toaster as Sonner, toast as sonner, type ExternalToast } from "sonner";
import { CircleAlert, CircleCheck } from "lucide-react";
import { cn } from "@/lib/utils";
import { useLayersCopy } from "../hooks/use-layers-copy";
import { useAppFab, useAppFloatingBar, useAppWidth } from "../hooks/use-app-width";
import { OPEN_LAYER_SELECTOR, TOASTER_SELECTOR, layerToastPlacement, parseOpenLayer, readOpenLayer } from "../hooks/toast-layer";
import { createToastTimers } from "../hooks/toast-timers";

/**
 * Toasts v2 (PLANO_REDESIGN_UX_UI.md §4.7, APP-507).
 *
 * A second sonner `Toaster` with `id="v2"` lives next to the v1 one (rendered by the App root layout only when the
 * account sees v2). Sonner sends a toast with `toasterId: "v2"` only to this Toaster, and toasts without it only to
 * the v1 one, so v1 screens that still call `toast()` from "sonner" keep their look while v2 code imports `toast` from
 * here. Look: inverted surface (near-black on light, near-white on dark), radius 12, 3.2 s. A toast with an action
 * ("Desfazer") lasts 8 s of unattended time: its clock stops while it is hovered or focused and while a modal layer is
 * open, and resumes after (`toast-timers.ts`, APP-520 QA I3). Position: bottom right on desktop; above the bottom bar (88 px + safe area) below 900 px, or above the + button
 * of the shell (152 px + safe area) while it is visible.
 * With a layer open (APP-543): a dialog sends them to the top; a side sheet to the bottom of the free area on its left,
 * or just above the sheet's footer when there is no room (`layerToastPlacement` in `hooks/toast-layer.ts`), so a toast
 * never covers the panel's title or status button.
 */
export const V2_TOASTER_ID = "v2";
export const TOAST_MS = 3200;
export const TOAST_ACTION_MS = 8000;

/** One clock for every toast with an action (module-level: toasts are called from anywhere, not only components). */
const actionTimers = createToastTimers((id) => sonner.dismiss(id));
let seq = 0;

/** `secondary` (APP-527): a quieter second action shown before `action` (e.g. "Ver" before "Desfazer"). Needs `action`. */
type Opts = { action?: { label: string; onClick: () => void }; secondary?: { label: string; onClick: () => void }; icon?: React.ReactNode; duration?: number; id?: string | number };

function base(o: Opts = {}): ExternalToast {
  if (o.action) {
    // Sonner never closes it by itself; our clock does (pauses on hover, focus and open layers).
    const id = o.id ?? `v2a-${++seq}`;
    actionTimers.add(id, o.duration ?? TOAST_ACTION_MS);
    return {
      toasterId: V2_TOASTER_ID,
      id,
      icon: o.icon,
      duration: Infinity,
      onDismiss: () => actionTimers.remove(id),
      onAutoClose: () => actionTimers.remove(id),
      action: {
        label: o.action.label,
        onClick: () => {
          actionTimers.remove(id);
          o.action!.onClick();
        },
      },
      ...(o.secondary
        ? {
            cancel: {
              label: o.secondary.label,
              onClick: () => {
                actionTimers.remove(id);
                o.secondary!.onClick();
              },
            },
          }
        : {}),
    };
  }
  return { toasterId: V2_TOASTER_ID, id: o.id, icon: o.icon, duration: o.duration ?? TOAST_MS };
}

/** v2 toast. `toast("Guardada", { action: { label: "Desfazer", onClick } })`. */
export function toast(message: React.ReactNode, o?: Opts) {
  return sonner(message, base(o));
}
toast.success = (message: React.ReactNode, o?: Opts) => sonner(message, base({ icon: <CircleCheck aria-hidden="true" />, ...o }));
toast.error = (message: React.ReactNode, o?: Opts) =>
  sonner(message, { ...base({ icon: <CircleAlert aria-hidden="true" />, ...o }), className: "v2-toast--error" });
toast.dismiss = (id?: string | number) => {
  if (id != null) actionTimers.remove(id);
  return sonner.dismiss(id);
};

const ABOVE_BAR = "calc(88px + env(safe-area-inset-bottom))";
/** Above the floating + button of the shell (bottom 84 + 56 px high + 12 px gap). */
const ABOVE_FAB = "calc(152px + env(safe-area-inset-bottom))";

/** true while a v2 Sheet, Dialog or AlertDialog is open (watched on <body>, where Radix portals them). */
export function useLayerOpen(): boolean {
  return React.useSyncExternalStore(
    (cb) => {
      const mo = new MutationObserver(cb);
      mo.observe(document.body, { subtree: true, childList: true, attributes: true, attributeFilter: ["data-state"] });
      return () => mo.disconnect();
    },
    () => Boolean(document.querySelector(OPEN_LAYER_SELECTOR)),
    () => false,
  );
}

/**
 * The open layer and its box ("sheet:<width>:<footer height>", "dialog" or ""), for placing toasts (APP-543).
 * Re-read on DOM changes under <body> and on resize.
 */
function useOpenLayerKey(): string {
  return React.useSyncExternalStore(
    (cb) => {
      const mo = new MutationObserver(cb);
      mo.observe(document.body, { subtree: true, childList: true, attributes: true, attributeFilter: ["data-state", "class", "style"] });
      window.addEventListener("resize", cb);
      return () => {
        mo.disconnect();
        window.removeEventListener("resize", cb);
      };
    },
    () => readOpenLayer(),
    () => "",
  );
}

export function ToasterV2() {
  const c = useLayersCopy();
  // Device class from the shell (APP-511): phones and tablets get full-width toasts above the bottom bar and the + button.
  const width = useAppWidth();
  const fab = useAppFab();
  const narrow = width !== "wide";
  // A visible FloatingBar (APP-518) lifts the toasts by its height + 8 px, so a toast never covers it.
  const fbar = useAppFloatingBar();
  const lift = fbar > 0 ? fbar + 8 : 0;
  const bottom = lift ? `calc(${fab ? 152 : 88}px + ${lift}px + env(safe-area-inset-bottom))` : fab ? ABOVE_FAB : ABOVE_BAR;
  // With a layer open the toasts move so the layer never hides them and they never hide the layer (APP-513 QA F2,
  // APP-543): a dialog sends them to the top; a side sheet to the free area on its left, or just above its footer when
  // there is no room. The toaster stays clickable above the scrim (pointer-events in CSS, outside clicks ignored).
  const layerKey = useOpenLayerKey();
  const openLayer = parseOpenLayer(layerKey);
  const layer = openLayer !== null;
  // Action toasts keep their time while a layer is open (the hired dialog after a move, the panel) …
  React.useEffect(() => {
    if (!layer) return;
    actionTimers.pause("layer");
    return () => actionTimers.resume("layer");
  }, [layer]);
  // … and while the pointer or the focus is inside the toaster.
  React.useEffect(() => {
    const inside = (n: EventTarget | null) => n instanceof Element && !!n.closest(TOASTER_SELECTOR);
    const over = (e: PointerEvent) => inside(e.target) && actionTimers.pause("hover");
    const out = (e: PointerEvent) => inside(e.target) && !inside(e.relatedTarget) && actionTimers.resume("hover");
    const fin = (e: FocusEvent) => (inside(e.target) ? actionTimers.pause("focus") : actionTimers.resume("focus"));
    const fout = (e: FocusEvent) => inside(e.target) && !inside(e.relatedTarget) && actionTimers.resume("focus");
    document.addEventListener("pointerover", over);
    document.addEventListener("pointerout", out);
    document.addEventListener("focusin", fin);
    document.addEventListener("focusout", fout);
    return () => {
      document.removeEventListener("pointerover", over);
      document.removeEventListener("pointerout", out);
      document.removeEventListener("focusin", fin);
      document.removeEventListener("focusout", fout);
    };
  }, []);
  const placed = openLayer ? layerToastPlacement(openLayer, typeof window === "undefined" ? 0 : window.innerWidth) : null;
  const position = placed ? placed.position : narrow ? "bottom-center" : "bottom-right";
  const offset = placed ? placed.offset : narrow ? { bottom, left: 16, right: 16 } : lift ? { bottom: 24 + lift, right: 24 } : 24;
  return (
    <Sonner
      id={V2_TOASTER_ID}
      className={cn("v2-toaster", placed && `v2-toaster--${openLayer?.kind === "dialog" ? "top" : placed.position === "bottom-left" ? "beside-sheet" : "above-footer"}`)}
      containerAriaLabel={c.toasts}
      position={position}
      offset={offset}
      mobileOffset={placed ? placed.offset : { bottom, left: 16, right: 16 }}
      gap={8}
      visibleToasts={3}
      toastOptions={{
        unstyled: true,
        classNames: {
          toast: "v2-toast",
          title: "v2-toast-title",
          icon: "v2-toast-icon",
          actionButton: "v2-toast-action",
          cancelButton: "v2-toast-action v2-toast-action--secondary",
          content: "v2-toast-content",
        },
      }}
    />
  );
}

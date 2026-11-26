"use client";

import * as React from "react";
import { Toaster as Sonner, toast as sonner, type ExternalToast } from "sonner";
import { CircleAlert, CircleCheck } from "lucide-react";
import { useLayersCopy } from "../hooks/use-layers-copy";
import { useAppFab, useAppWidth } from "../hooks/use-app-width";

/**
 * Toasts v2 (PLANO_REDESIGN_UX_UI.md §4.7, APP-507).
 *
 * A second sonner `Toaster` with `id="v2"` lives next to the v1 one (rendered by the App root layout only when the
 * account sees v2). Sonner sends a toast with `toasterId: "v2"` only to this Toaster, and toasts without it only to
 * the v1 one, so v1 screens that still call `toast()` from "sonner" keep their look while v2 code imports `toast` from
 * here. Look: inverted surface (near-black on light, near-white on dark), radius 12, 3.2 s, or 5 s when there is an
 * action ("Desfazer"). Position: bottom right on desktop; above the bottom bar (88 px + safe area) below 900 px, or above the + button
 * of the shell (152 px + safe area) while it is visible.
 */
export const V2_TOASTER_ID = "v2";
export const TOAST_MS = 3200;
export const TOAST_ACTION_MS = 5000;

type Opts = { action?: { label: string; onClick: () => void }; icon?: React.ReactNode; duration?: number; id?: string | number };

function base(o: Opts = {}): ExternalToast {
  return {
    toasterId: V2_TOASTER_ID,
    id: o.id,
    icon: o.icon,
    duration: o.duration ?? (o.action ? TOAST_ACTION_MS : TOAST_MS),
    action: o.action ? { label: o.action.label, onClick: () => o.action!.onClick() } : undefined,
  };
}

/** v2 toast. `toast("Guardada", { action: { label: "Desfazer", onClick } })`. */
export function toast(message: React.ReactNode, o?: Opts) {
  return sonner(message, base(o));
}
toast.success = (message: React.ReactNode, o?: Opts) => sonner(message, base({ icon: <CircleCheck aria-hidden="true" />, ...o }));
toast.error = (message: React.ReactNode, o?: Opts) =>
  sonner(message, { ...base({ icon: <CircleAlert aria-hidden="true" />, ...o }), className: "v2-toast--error" });
toast.dismiss = (id?: string | number) => sonner.dismiss(id);

const ABOVE_BAR = "calc(88px + env(safe-area-inset-bottom))";
/** Above the floating + button of the shell (bottom 84 + 56 px high + 12 px gap). */
const ABOVE_FAB = "calc(152px + env(safe-area-inset-bottom))";

export function ToasterV2() {
  const c = useLayersCopy();
  // Device class from the shell (APP-511): phones and tablets get full-width toasts above the bottom bar and the + button.
  const width = useAppWidth();
  const fab = useAppFab();
  const narrow = width !== "wide";
  const bottom = fab ? ABOVE_FAB : ABOVE_BAR;
  return (
    <Sonner
      id={V2_TOASTER_ID}
      className="v2-toaster"
      containerAriaLabel={c.toasts}
      position={narrow ? "bottom-center" : "bottom-right"}
      offset={narrow ? { bottom, left: 16, right: 16 } : 24}
      mobileOffset={{ bottom, left: 16, right: 16 }}
      gap={8}
      visibleToasts={3}
      toastOptions={{
        unstyled: true,
        classNames: {
          toast: "v2-toast",
          title: "v2-toast-title",
          icon: "v2-toast-icon",
          actionButton: "v2-toast-action",
          content: "v2-toast-content",
        },
      }}
    />
  );
}

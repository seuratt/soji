"use client";

import * as React from "react";
import { AlertDialog as AlertPrimitive } from "radix-ui";
import { cn } from "@/lib/utils";
import { Button } from "./button";
import { useLayersCopy } from "../hooks/use-layers-copy";
import { returnFocus } from "../hooks/focus-return";
import { keepLayerOnToast } from "../hooks/toast-layer";

/**
 * AlertDialog v2 (PLANO_REDESIGN_UX_UI.md §4.7, APP-507): only for the three losses that cannot be undone
 * (delete a whole CV, delete the account, cancel the subscription). Everything else uses `useUndoable`.
 *
 * Title, one sentence with the consequence, Cancel (secondary, initial focus) and the action (danger).
 * `onConfirm` may return a promise: the action button shows loading and the dialog stays open until it settles;
 * if it throws, the dialog stays open so the person can try again.
 */
export function AlertDialog({
  open,
  onOpenChange,
  trigger,
  title,
  description,
  confirmLabel,
  cancelLabel,
  onConfirm,
  stacked,
  children,
  confirmDisabledReason,
}: {
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  trigger?: React.ReactNode;
  title: React.ReactNode;
  description: React.ReactNode;
  confirmLabel: string;
  cancelLabel?: string;
  onConfirm: () => void | Promise<void>;
  /**
   * Shown over a v1 modal (shadcn, z-50) that is still open: the scrim and the dialog go above it. Only for the migration
   * bridges (APP-530: "Sair sem guardar?" over the v1 CV editor); remove with the bridge (APP-532).
   */
  stacked?: boolean;
  /**
   * Extra content between the sentence and the buttons (APP-532: the typed e-mail that confirms deleting the account).
   * Keep it to one control; the dialog is still a yes/no question.
   */
  children?: React.ReactNode;
  /** While set, the action is unavailable and this reason shows under it (e.g. "Escreve o teu e-mail para confirmar."). */
  confirmDisabledReason?: string;
}) {
  const c = useLayersCopy();
  const [internal, setInternal] = React.useState(false);
  const isOpen = open ?? internal;
  const setOpen = (o: boolean) => {
    if (open === undefined) setInternal(o);
    onOpenChange?.(o);
  };
  const [busy, setBusy] = React.useState(false);
  // A second click while onConfirm runs is ignored (state updates land a render later; APP-530 QA M1).
  const inFlight = React.useRef(false);
  const returnTo = React.useRef<HTMLElement | null>(null);

  return (
    <AlertPrimitive.Root open={isOpen} onOpenChange={(o) => !busy && setOpen(o)}>
      {trigger && <AlertPrimitive.Trigger asChild>{trigger}</AlertPrimitive.Trigger>}
      <AlertPrimitive.Portal>
        <AlertPrimitive.Overlay className={cn("v2-scrim", stacked && "v2-scrim--stacked")} />
        <AlertPrimitive.Content
          className={cn("v2-dialog v2-alert", stacked && "v2-alert--stacked")}
          aria-modal="true"
          onFocusOutside={keepLayerOnToast}
          onOpenAutoFocus={() => {
            returnTo.current = document.activeElement as HTMLElement | null; // Radix then focuses Cancel
          }}
          onCloseAutoFocus={(e) => {
            e.preventDefault();
            returnFocus(returnTo.current);
          }}
        >
          <span className="v2-dialog-handle" aria-hidden="true" />
          <AlertPrimitive.Title className="v2-layer-title v2-dialog-title">{title}</AlertPrimitive.Title>
          <AlertPrimitive.Description className="v2-body v2-dialog-desc">{description}</AlertPrimitive.Description>
          {children != null && <div className="v2-alert-body">{children}</div>}
          <div className="v2-dialog-f v2-alert-f">
            <AlertPrimitive.Cancel asChild>
              <Button variant="secondary" disabled={busy}>
                {cancelLabel ?? c.cancel}
              </Button>
            </AlertPrimitive.Cancel>
            <Button
              variant="danger"
              loading={busy}
              disabledReason={confirmDisabledReason}
              reasonPlacement="below"
              onClick={async () => {
                if (inFlight.current || confirmDisabledReason) return;
                inFlight.current = true;
                setBusy(true);
                try {
                  await onConfirm();
                  setBusy(false);
                  setOpen(false);
                } catch {
                  setBusy(false);
                } finally {
                  inFlight.current = false;
                }
              }}
            >
              {confirmLabel}
            </Button>
          </div>
        </AlertPrimitive.Content>
      </AlertPrimitive.Portal>
    </AlertPrimitive.Root>
  );
}

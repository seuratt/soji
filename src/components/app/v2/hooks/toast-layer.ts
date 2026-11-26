/**
 * Toasts and modal layers (APP-513 QA F2). While a Sheet, Dialog or AlertDialog is open, v2 toasts move to the top of the
 * screen (below the top bar) and stay clickable above the scrim, so a pending "Desfazer" is never lost.
 *
 * - Radix modal layers set `pointer-events: none` on <body>; the toaster sets `pointer-events: auto` on itself (CSS).
 * - A click inside the toaster would count as "outside" the layer and close it: `keepLayerOnToast` cancels that.
 */
export const TOASTER_SELECTOR = "[data-sonner-toaster]";
export const OPEN_LAYER_SELECTOR = '.v2-dialog[data-state="open"], .v2-sheet[data-state="open"], .v2-alert[data-state="open"]';

type OutsideEvent = { target: EventTarget | null; preventDefault: () => void };

/** For `onInteractOutside` / `onPointerDownOutside` / `onFocusOutside` of a layer: ignore events coming from a toast. */
export function keepLayerOnToast(e: OutsideEvent) {
  const t = e.target as Element | null;
  if (t && typeof t.closest === "function" && t.closest(TOASTER_SELECTOR)) e.preventDefault();
}

/** Composes the layer's own handler with the toast rule (the caller's handler runs first). */
export function withToastGuard<E extends OutsideEvent>(own?: (e: E) => void) {
  return (e: E) => {
    own?.(e);
    keepLayerOnToast(e);
  };
}

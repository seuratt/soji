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

/**
 * Where the toasts go while a layer is open (APP-543). Before, every open layer sent them to the top of the screen,
 * where they covered the title and the status button of a side panel.
 *
 * - Dialog or AlertDialog (centred): top of the screen, below the top bar (unchanged).
 * - Sheet on a wide screen with room on its left (≥ toast width + 2 × 24 px): bottom of that free area, centred in it,
 *   outside the panel, above the scrim (still clickable).
 * - Sheet without that room (full-screen sheet on phones and tablets, or a narrow desktop window): just above the
 *   sheet's fixed footer, never over its header. With no footer, 16 px from the bottom.
 */
export const OPEN_SHEET_SELECTOR = '.v2-sheet[data-state="open"]';
export const TOAST_WIDTH = 380;
const GAP = 24;

export type OpenLayer = { kind: "sheet"; width: number; footer: number } | { kind: "dialog" };
export type Placement = {
  position: "top-center" | "bottom-left" | "bottom-center";
  offset: { top?: string | number; bottom?: string | number; left?: number; right?: number };
};

export const BELOW_TOP_BAR = "calc(68px + env(safe-area-inset-top))";

export function layerToastPlacement(layer: OpenLayer, viewport: number): Placement {
  if (layer.kind === "dialog") return { position: "top-center", offset: { top: BELOW_TOP_BAR, left: 16, right: 16 } };
  const free = viewport - layer.width;
  if (layer.width < viewport && free >= TOAST_WIDTH + GAP * 2) {
    return { position: "bottom-left", offset: { bottom: GAP, left: Math.round((free - TOAST_WIDTH) / 2) } };
  }
  // The footer height already includes the safe area (its padding uses env(safe-area-inset-bottom)).
  const bottom = layer.footer > 0 ? layer.footer + 8 : 16;
  return { position: "bottom-center", offset: { bottom, left: 16, right: 16 } };
}

/** Reads the open layer from the DOM (Radix portals layers to <body>). A string, so useSyncExternalStore can compare it. */
export function readOpenLayer(doc: Document = document): string {
  const sheet = doc.querySelector<HTMLElement>(OPEN_SHEET_SELECTOR);
  if (sheet) {
    const w = Math.round(sheet.getBoundingClientRect().width);
    const f = sheet.querySelector<HTMLElement>(".v2-sheet-f");
    return `sheet:${w}:${f ? Math.round(f.getBoundingClientRect().height) : 0}`;
  }
  return doc.querySelector(OPEN_LAYER_SELECTOR) ? "dialog" : "";
}

export function parseOpenLayer(s: string): OpenLayer | null {
  if (!s) return null;
  if (s === "dialog") return { kind: "dialog" };
  const [, w, f] = s.split(":");
  return { kind: "sheet", width: Number(w) || 0, footer: Number(f) || 0 };
}

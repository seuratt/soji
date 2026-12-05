/**
 * Motion spec M14: dragging a full-screen sheet down by its header on a phone. Pure decision, tested apart:
 * close when it travelled a third of its height, or was flicked down fast; otherwise spring back.
 */
export const SHEET_CLOSE_FRACTION = 0.3;
/** px per ms: a flick this fast closes even a short drag. */
export const SHEET_FLICK_SPEED = 0.6;
/** Below this the gesture is a tap, not a drag. */
export const SHEET_DRAG_SLOP = 6;

export function sheetDragDecision(dy: number, ms: number, height: number): "close" | "back" | "tap" {
  if (dy < SHEET_DRAG_SLOP) return "tap";
  const speed = ms > 0 ? dy / ms : 0;
  return dy >= height * SHEET_CLOSE_FRACTION || speed >= SHEET_FLICK_SPEED ? "close" : "back";
}

/** Scrim opacity while the sheet follows the finger: 1 at rest, fading to 0 as the sheet travels its full height. */
export function sheetScrimOpacity(dy: number, height: number): number {
  if (!(height > 0)) return 1;
  return Math.min(1, Math.max(0, 1 - dy / height));
}

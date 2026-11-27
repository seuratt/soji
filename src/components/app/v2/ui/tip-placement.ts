/**
 * APP-535/536 QA I2 · where a Tip goes. A tip must never cover an interactive element other than its target, and
 * should not cover the page heading. Given the target box, the tip size, the boxes to avoid and the viewport, it
 * tries each side (the preferred one first, then right, left, bottom, top) and, on that side, slides along the cross
 * axis in small steps while staying level with the target (the arrow always points at it); the first spot that fits the viewport and touches nothing wins. When every spot covers
 * something (small screens, dense pages), the spot that covers the least wins (controls weigh 10, the heading 1);
 * the tip text lets clicks through, so a covered control still works. Pure, tested.
 */
export type Side = "top" | "right" | "bottom" | "left";
export type Box = { x: number; y: number; w: number; h: number };
/** A box to avoid; `weight` 10 for controls (default), 1 for the page heading (text). */
export type Obstacle = Box & { weight?: number };
export type Placement = { side: Side; alignOffset: number };

const GAP = 10; // sideOffset of the popover
const PAD = 12; // collision padding from the viewport edges
const STEP = 8;

/** The tip must stay level with its target (so the arrow points at it): beside → shared rows; above/below → shared columns. */
const touchesLine = (a: Box, b: Box, side: Side) =>
  side === "left" || side === "right" ? b.y < a.y + a.h && a.y < b.y + b.h : b.x < a.x + a.w && a.x < b.x + b.w;

const overlaps = (a: Box, b: Box) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;

/** The tip's box for a side and a slide (align "start": the tip's leading edge starts at the target's). */
export function tipBox(anchor: Box, size: { w: number; h: number }, side: Side, offset: number): Box {
  switch (side) {
    case "right":
      return { x: anchor.x + anchor.w + GAP, y: anchor.y + offset, w: size.w, h: size.h };
    case "left":
      return { x: anchor.x - GAP - size.w, y: anchor.y + offset, w: size.w, h: size.h };
    case "bottom":
      return { x: anchor.x + offset, y: anchor.y + anchor.h + GAP, w: size.w, h: size.h };
    case "top":
      return { x: anchor.x + offset, y: anchor.y - GAP - size.h, w: size.w, h: size.h };
  }
}

export function pickTipPlacement(
  anchor: Box,
  size: { w: number; h: number },
  avoid: Obstacle[],
  viewport: { w: number; h: number },
  prefer: Side = "bottom",
  maxSlide = 400,
): Placement {
  const order: Side[] = [prefer, ...(["right", "left", "bottom", "top"] as Side[]).filter((s) => s !== prefer)];
  const fits = (b: Box) => b.x >= PAD && b.y >= PAD && b.x + b.w <= viewport.w - PAD && b.y + b.h <= viewport.h - PAD;
  let best: { p: Placement; cost: number } | null = null;
  for (const side of order) {
    // Slide toward the free space: 0, +8, −8, +16, −16, … (the tip keeps touching the target's line when it can).
    const offsets = [0];
    for (let d = STEP; d <= maxSlide; d += STEP) offsets.push(d, -d);
    for (const off of offsets) {
      const b = tipBox(anchor, size, side, off);
      if (!fits(b) || !touchesLine(anchor, b, side)) continue;
      const cost = avoid.reduce((n, o) => n + (overlaps(b, o) ? (o.weight ?? 10) : 0), 0);
      if (cost === 0) return { side, alignOffset: off };
      if (!best || cost < best.cost) best = { p: { side, alignOffset: off }, cost };
    }
  }
  return best?.p ?? { side: prefer, alignOffset: 0 };
}

/** What a tip may not cover: focusable controls (weight 10) and the page title block (weight 1), minus the target and the tip itself. */
export const TIP_AVOID_SELECTOR =
  'a[href], button, input, select, textarea, [tabindex]:not([tabindex="-1"]), [role="button"], [role="checkbox"], [role="switch"], #app-main .v2-ph-text';
export const TIP_HEADING_SELECTOR = "#app-main .v2-ph-text";

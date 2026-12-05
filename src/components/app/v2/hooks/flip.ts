/**
 * FLIP maths (motion spec M5/M6): where each tracked element was and is, relative to its container (scroll included),
 * and which ones moved enough to animate. Pure, so it is tested without a browser.
 *
 * Positions are LAYOUT positions: the hook removes its own in-flight slide before handing them here, so a re-render in
 * the middle of a slide never records a half-way position (that made rows cancel their trip or jump).
 */
export type Box = { x: number; y: number; w: number; h: number };
/** A tracked element: its layout box and, when the list opts in (`data-flip-group`), the group or column it sits in. */
export type FlipItem = Box & { group?: string | null };
/** Where an in-flight slide currently draws the element, relative to its layout position. */
export type Offset = { dx: number; dy: number };
/**
 * One real layout change. `dx/dy`: where the element is drawn now relative to its new layout position (the slide starts
 * there and ends at 0). `animate`: false when neither end is in the viewport (off-screen rows snap). `highlight`: the
 * item changed group or column (M6); a plain re-sort or filter never highlights (M5 is slide only). `moved`: the layout
 * position changed (false for a group change in the same slot: highlight only, a running slide carries on).
 */
export type FlipMove = { id: string; dx: number; dy: number; animate: boolean; highlight: boolean; moved: boolean };

/** Smaller moves than this are layout noise (sub-pixel, font load) and are not animated. */
export const FLIP_MIN_PX = 2;
/** More tracked elements than this: skip FLIP (a long list would cost more than it explains). */
export const FLIP_MAX_ITEMS = 240;

export type FlipOpts = {
  /** The container width changed (resize): nothing animates, positions are just recorded. */
  widthChanged?: boolean;
  /** Offsets of slides still running from an earlier change, by id (the start point of a new slide includes them). */
  inFlight?: Map<string, Offset>;
  /** Visible band in container coordinates ([top, bottom]); omitted = everything counts as visible. */
  viewport?: { top: number; bottom: number };
};

const overlaps = (y: number, h: number, v: { top: number; bottom: number }) => y < v.bottom && y + h > v.top;

/**
 * Elements present before and after whose LAYOUT position changed, or whose group key changed. An element whose layout
 * is unchanged is not slid (a slide still running on it carries on); if its group changed it still gets the highlight
 * (a row that lands in the same slot of its new group, M6). A width change of the container means a resize: nothing
 * moves.
 */
export function flipMoves(prev: Map<string, FlipItem>, next: Map<string, FlipItem>, opts: FlipOpts = {}): FlipMove[] {
  if (opts.widthChanged || prev.size === 0 || next.size > FLIP_MAX_ITEMS) return [];
  const out: FlipMove[] = [];
  for (const [id, b] of next) {
    const a = prev.get(id);
    if (!a || !b.h || !a.h) continue;
    const highlight = a.group != null && b.group != null && a.group !== b.group;
    if (Math.abs(a.x - b.x) < FLIP_MIN_PX && Math.abs(a.y - b.y) < FLIP_MIN_PX) {
      // Layout did not change: nothing slides; a group change still says where the item went.
      if (highlight) out.push({ id, dx: 0, dy: 0, animate: false, highlight, moved: false });
      continue;
    }
    const off = opts.inFlight?.get(id);
    const fromX = a.x + (off?.dx ?? 0); // where it is drawn right now
    const fromY = a.y + (off?.dy ?? 0);
    const dx = fromX - b.x;
    const dy = fromY - b.y;
    const v = opts.viewport;
    const animate = (Math.abs(dx) >= FLIP_MIN_PX || Math.abs(dy) >= FLIP_MIN_PX) && (!v || overlaps(fromY, a.h, v) || overlaps(b.y, b.h, v));
    out.push({ id, dx, dy, animate, highlight, moved: true });
  }
  return out;
}

/** Offset still drawn by a slide that started at `from` and is `progress` (0..1, eased) of the way to its end. */
export function slideOffset(from: Offset, progress: number | null | undefined): Offset {
  const p = progress == null || !Number.isFinite(progress) ? 1 : Math.min(1, Math.max(0, progress));
  return { dx: from.dx * (1 - p), dy: from.dy * (1 - p) };
}

/** "320ms" / "0.32s" → 320 (motion tokens read from CSS); fallback when unreadable. */
export function tokenMs(v: string, fallback: number): number {
  const m = /^\s*([\d.]+)\s*(ms|s)\s*$/.exec(v);
  if (!m) return fallback;
  const n = Number(m[1]) * (m[2] === "s" ? 1000 : 1);
  return Number.isFinite(n) ? n : fallback;
}

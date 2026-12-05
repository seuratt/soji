/**
 * FLIP maths (motion spec M5/M6): where each tracked element was and is, relative to its container (scroll included),
 * and which ones moved enough to animate. Pure, so it is tested without a browser.
 */
export type Box = { x: number; y: number; w: number; h: number };
export type FlipMove = { id: string; dx: number; dy: number; far: boolean };

/** Smaller moves than this are layout noise (sub-pixel, font load) and are not animated. */
export const FLIP_MIN_PX = 2;
/** More tracked elements than this: skip FLIP (a long list would cost more than it explains). */
export const FLIP_MAX_ITEMS = 240;

/**
 * Elements present before and after whose box moved. `far`: it moved more than 1.5× its own height (it changed group or
 * column, motion M6), so it also gets a short highlight. A width change of the container means a resize: nothing moves.
 */
export function flipMoves(prev: Map<string, Box>, next: Map<string, Box>, opts: { widthChanged?: boolean } = {}): FlipMove[] {
  if (opts.widthChanged || prev.size === 0 || next.size > FLIP_MAX_ITEMS) return [];
  const out: FlipMove[] = [];
  for (const [id, b] of next) {
    const a = prev.get(id);
    if (!a || !b.h || !a.h) continue;
    const dx = a.x - b.x;
    const dy = a.y - b.y;
    if (Math.abs(dx) < FLIP_MIN_PX && Math.abs(dy) < FLIP_MIN_PX) continue;
    out.push({ id, dx, dy, far: Math.abs(dy) > b.h * 1.5 || Math.abs(dx) > b.w * 0.75 });
  }
  return out;
}

/** "320ms" / "0.32s" → 320 (motion tokens read from CSS); fallback when unreadable. */
export function tokenMs(v: string, fallback: number): number {
  const m = /^\s*([\d.]+)\s*(ms|s)\s*$/.exec(v);
  if (!m) return fallback;
  const n = Number(m[1]) * (m[2] === "s" ? 1000 : 1);
  return Number.isFinite(n) ? n : fallback;
}

/**
 * Pure count-up maths for useCountUp (APP-503, PLANO_REDESIGN_UX_UI.md §4.6). Kept apart from React so it is tested
 * without a DOM.
 */

/** Ease-out cubic: fast start, gentle arrival. */
export const easeOutCubic = (t: number) => 1 - Math.pow(1 - Math.min(1, Math.max(0, t)), 3);

/** The value shown `elapsed` ms into a count from `from` to `to` lasting `duration` ms. */
export function countUpValue(from: number, to: number, elapsed: number, duration: number): number {
  if (duration <= 0 || elapsed >= duration) return to;
  return from + (to - from) * easeOutCubic(elapsed / duration);
}

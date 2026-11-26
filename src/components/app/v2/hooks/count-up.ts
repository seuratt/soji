/**
 * Pure count-up maths for useCountUp (APP-503, PLANO_REDESIGN_UX_UI.md §4.6). Kept apart from React so it is tested
 * without a DOM.
 *
 * Rules (Lead Designer, 2026-11-26):
 * - the server and the first paint show the final value (no 0 in SSR, no hydration mismatch, works without JS);
 * - a count only happens when the value changes after mount, and starts from the number currently on screen;
 * - with reduced motion it jumps straight to the new value.
 */

/** Ease-out cubic: fast start, gentle arrival. */
export const easeOutCubic = (t: number) => 1 - Math.pow(1 - Math.min(1, Math.max(0, t)), 3);

/** The value shown `elapsed` ms into a count from `from` to `to` lasting `duration` ms. */
export function countUpValue(from: number, to: number, elapsed: number, duration: number): number {
  if (duration <= 0 || elapsed >= duration) return to;
  return from + (to - from) * easeOutCubic(elapsed / duration);
}

/** What the first render (server and hydration) shows: always the final value. */
export const initialCountUp = (value: number) => value;

/** Whether a change of target should animate from what is on screen. */
export function shouldCountUp(displayed: number, target: number, opts: { reducedMotion: boolean; duration: number }): boolean {
  return !opts.reducedMotion && opts.duration > 0 && displayed !== target;
}

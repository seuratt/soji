/**
 * "Já te candidataste?" when the person comes back (APP-552 QA I1). Pure, testable: the panel arms it SYNCHRONOUSLY in the
 * click that opens the listing or the e-mail (before any await), so a tab switch that happens while `startApply` is still
 * pending is not lost. `away()` on hidden/blur, `back()` on visible/focus: true once, when the person left after arming.
 */
export function createReturnWatch() {
  let armed = false;
  let left = false;
  return {
    /** Call in the click handler, before awaiting anything. */
    arm() {
      armed = true;
      left = false;
    },
    /** The recording failed: nothing to ask. */
    disarm() {
      armed = false;
      left = false;
    },
    away() {
      if (armed) left = true;
    },
    /** True (once) when the person comes back after leaving; the watch then disarms. */
    back(): boolean {
      if (!armed || !left) return false;
      armed = false;
      left = false;
      return true;
    },
    get armed() {
      return armed;
    },
  };
}
export type ReturnWatch = ReturnType<typeof createReturnWatch>;

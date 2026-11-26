/**
 * Logic of `useDelayedFlag` (APP-509, PLANO §4.6): a loading flag that only turns on after `delay` ms, so fast loads never
 * flash a skeleton. Turning off is immediate. Pure and timer-based so it can be tested with fake timers.
 */
export function createDelayedFlag(delay: number, onChange: (shown: boolean) => void) {
  let timer: ReturnType<typeof setTimeout> | null = null;
  let shown = false;
  const clear = () => {
    if (timer != null) clearTimeout(timer);
    timer = null;
  };
  return {
    set(loading: boolean) {
      if (loading) {
        if (shown || timer != null) return;
        timer = setTimeout(() => {
          timer = null;
          shown = true;
          onChange(true);
        }, delay);
      } else {
        clear();
        if (shown) {
          shown = false;
          onChange(false);
        }
      }
    },
    dispose: clear,
  };
}

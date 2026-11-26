/**
 * Timers of toasts with an action ("Desfazer"), APP-520 QA I3. Pure (clock injected), so it is testable.
 *
 * - Each toast with an action lives `TOAST_ACTION_MS` (8 s) of *visible, unattended* time.
 * - The clock stops while the pointer or the keyboard focus is inside the toaster, and while a modal layer (Sheet,
 *   Dialog, AlertDialog) is open, e.g. the "hired" dialog right after a move: the "Desfazer" is never lost behind it.
 * - Several reasons can pause at once; the clock resumes with the time that was left only when all of them are gone.
 */
export type ToastId = string | number;
export type Clock = { set: (fn: () => void, ms: number) => unknown; clear: (handle: unknown) => void; now: () => number };

const realClock: Clock = {
  set: (fn, ms) => setTimeout(fn, ms),
  clear: (h) => clearTimeout(h as ReturnType<typeof setTimeout>),
  now: () => Date.now(),
};

export type PauseReason = "hover" | "focus" | "layer";

export function createToastTimers(dismiss: (id: ToastId) => void, clock: Clock = realClock) {
  type Item = { remaining: number; started: number | null; handle: unknown };
  const items = new Map<ToastId, Item>();
  const reasons = new Set<PauseReason>();
  const start = (id: ToastId, it: Item) => {
    it.started = clock.now();
    it.handle = clock.set(() => {
      items.delete(id);
      dismiss(id);
    }, it.remaining);
  };
  const stop = (it: Item) => {
    if (it.started == null) return;
    clock.clear(it.handle);
    it.remaining = Math.max(0, it.remaining - (clock.now() - it.started));
    it.started = null;
  };
  return {
    add(id: ToastId, ms: number) {
      const old = items.get(id);
      if (old) stop(old);
      const it: Item = { remaining: ms, started: null, handle: null };
      items.set(id, it);
      if (!reasons.size) start(id, it);
    },
    remove(id: ToastId) {
      const it = items.get(id);
      if (!it) return;
      stop(it);
      items.delete(id);
    },
    pause(reason: PauseReason) {
      const wasRunning = reasons.size === 0;
      reasons.add(reason);
      if (wasRunning) items.forEach(stop);
    },
    resume(reason: PauseReason) {
      if (!reasons.delete(reason) || reasons.size) return;
      items.forEach((it, id) => start(id, it));
    },
    isPaused: () => reasons.size > 0,
    remaining: (id: ToastId) => items.get(id)?.remaining,
    has: (id: ToastId) => items.has(id),
  };
}

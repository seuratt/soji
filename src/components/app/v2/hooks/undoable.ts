/**
 * Undo instead of confirm (PLANO_REDESIGN_UX_UI.md §4.7, decision R2.3, APP-507). Pure logic, no React, so it is
 * testable: the real action runs at once; the toast offers "Undo", which runs the real inverse action once.
 *
 * - `do` fails → error toast with "Try again" (runs the whole thing again).
 * - "Undo" clicked twice → the inverse runs once (guard), then a "Restored" toast.
 * - `undo` fails → error toast; the guard is released so the person can try once more from a new toast.
 */
export type ToastAction = { label: string; onClick: () => void };
export type UndoToastApi = {
  show: (message: string, opts?: { action?: ToastAction; tone?: "default" | "success" }) => void;
  error: (message: string, opts?: { action?: ToastAction }) => void;
};
export type UndoCopy = { undo: string; undone: string; retry: string; failed: string; undoFailed: string };
export type UndoableRun = {
  do: () => Promise<unknown> | unknown;
  undo: () => Promise<unknown> | unknown;
  message: string;
  undoneMessage?: string;
  errorMessage?: string;
  /** Where focus goes after `do` succeeds (e.g. the next row). Default: leave it, or the page fallback if it vanished. */
  focusAfter?: () => HTMLElement | null;
};

export function createUndoable(toast: UndoToastApi, copy: UndoCopy, refocus?: (after?: () => HTMLElement | null) => void) {
  async function run(r: UndoableRun): Promise<boolean> {
    try {
      await r.do();
    } catch {
      toast.error(r.errorMessage ?? copy.failed, { action: { label: copy.retry, onClick: () => void run(r) } });
      return false;
    }
    refocus?.(r.focusAfter);
    let state: "idle" | "running" | "done" = "idle";
    const undo = async () => {
      if (state !== "idle") return;
      state = "running";
      try {
        await r.undo();
        state = "done";
        toast.show(r.undoneMessage ?? copy.undone, { tone: "success" });
      } catch {
        state = "idle";
        toast.error(copy.undoFailed, { action: { label: copy.undo, onClick: () => void undo() } });
      }
    };
    toast.show(r.message, { action: { label: copy.undo, onClick: () => void undo() } });
    return true;
  }
  return run;
}

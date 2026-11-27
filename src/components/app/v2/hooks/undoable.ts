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
  show: (message: string, opts?: { action?: ToastAction; secondary?: ToastAction; tone?: "default" | "success" }) => void;
  error: (message: string, opts?: { action?: ToastAction }) => void;
};
export type UndoCopy = { undo: string; undone: string; retry: string; failed: string; undoFailed: string };
export type UndoableRun = {
  do: () => Promise<unknown> | unknown;
  undo: () => Promise<unknown> | unknown;
  message: string;
  undoneMessage?: string;
  errorMessage?: string;
  /** Message when `undo` fails with a retryable error (e.g. "Sem ligação. Tenta outra vez."); default `undoFailed`. */
  undoErrorMessage?: string;
  /** Where focus goes after `do` succeeds (e.g. the next row). Default: leave it, or the page fallback if it vanished. */
  focusAfter?: () => HTMLElement | null;
  /**
   * Where focus goes after "Desfazer" succeeded (APP-520 QA I2): the restored row or card, which the undo remounts.
   * Resolved after the next paint, so the element can be looked up once it is back. Default: leave focus as it is.
   */
  focusAfterUndo?: () => HTMLElement | null;
  /**
   * A second, quieter action on the same toast, before "Desfazer" (APP-527 QA I4): e.g. "Ver" when the item moved out of the
   * view. Clicking it does not undo.
   */
  secondaryAction?: ToastAction;
};

/**
 * Thrown by `do` or `undo` when the server refused for a reason that trying again will not fix (the item changed
 * meanwhile, a plan limit, a duplicate). Its message is shown as is, with no "Try again" / "Undo" button (APP-519 QA).
 * Any other error (network, 500) keeps the retry.
 */
export class ActionRefused extends Error {
  readonly refused = true;
}
const isRefused = (e: unknown): e is ActionRefused => e instanceof ActionRefused || (typeof e === "object" && e !== null && (e as { refused?: unknown }).refused === true);

export function createUndoable(toast: UndoToastApi, copy: UndoCopy, refocus?: (after?: () => HTMLElement | null) => void) {
  async function run(r: UndoableRun): Promise<boolean> {
    try {
      await r.do();
    } catch (e) {
      if (isRefused(e)) toast.error(e.message);
      else toast.error(r.errorMessage ?? copy.failed, { action: { label: copy.retry, onClick: () => void run(r) } });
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
        if (r.focusAfterUndo) refocus?.(r.focusAfterUndo);
        toast.show(r.undoneMessage ?? copy.undone, { tone: "success" });
      } catch (e) {
        if (isRefused(e)) {
          state = "done"; // nothing to retry
          toast.error(e.message);
          return;
        }
        state = "idle";
        toast.error(r.undoErrorMessage ?? copy.undoFailed, { action: { label: copy.undo, onClick: () => void undo() } });
      }
    };
    toast.show(r.message, { action: { label: copy.undo, onClick: () => void undo() }, secondary: r.secondaryAction });
    return true;
  }
  return run;
}

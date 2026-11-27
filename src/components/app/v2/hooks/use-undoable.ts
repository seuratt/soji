"use client";

import * as React from "react";
import { createUndoable } from "./undoable";
import { toast } from "../ui/toast";
import { useLayersCopy } from "./use-layers-copy";
import { restoreFocusSoon } from "./focus-return";

/**
 * `const run = useUndoable(); run({ do: () => deleteTx(id), undo: () => restoreTx(id), message: "Movimento apagado" })`.
 * The server action runs at once (no wait), so the state is always real; "Desfazer" calls the inverse action.
 * Pass `focusAfter` (next or previous row) when the action removes the focused element; otherwise focus falls back to
 * the page main/h1 if it vanished.
 */
export function useUndoable() {
  const c = useLayersCopy();
  return React.useMemo(
    () =>
      createUndoable(
        {
          show: (message, opts) => (opts?.tone === "success" ? toast.success(message) : toast(message, { action: opts?.action, secondary: opts?.secondary })),
          error: (message, opts) => toast.error(message, { action: opts?.action }),
        },
        c,
        restoreFocusSoon,
      ),
    [c],
  );
}

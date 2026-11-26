"use client";

import * as React from "react";
import { createUndoable } from "./undoable";
import { toast } from "../ui/toast";
import { useLayersCopy } from "./use-layers-copy";

/**
 * `const run = useUndoable(); run({ do: () => deleteTx(id), undo: () => restoreTx(id), message: "Movimento apagado" })`.
 * The server action runs at once (no 5 s wait), so the state is always real; "Desfazer" calls the inverse action.
 */
export function useUndoable() {
  const c = useLayersCopy();
  return React.useMemo(
    () =>
      createUndoable(
        {
          show: (message, opts) => (opts?.tone === "success" ? toast.success(message) : toast(message, { action: opts?.action })),
          error: (message, opts) => toast.error(message, { action: opts?.action }),
        },
        c,
      ),
    [c],
  );
}

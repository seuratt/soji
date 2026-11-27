"use client";

import * as React from "react";

/**
 * Reordering and removing items of a list with buttons (APP-532 D QA I1/I2): keyboard users keep their place.
 *
 * - Items need stable ids (not their index): mark each item `data-reorder-item={id}` inside a container
 *   `data-reorder={listId}`, and its buttons `data-move="up" | "down"` and `data-remove`.
 * - After a move, focus follows the moved item to the same button; at the edge (that button is now disabled) it goes to
 *   the other one. A polite live region says the new position ("Movido para a posição 3 de 5.").
 * - After a remove, focus goes to the next item's first control, else the previous one's, else `fallback` (e.g. the
 *   "Adicionar" button).
 * Render `live` once, inside the layer that holds the list.
 */
export type MoveDir = "up" | "down";

/** Which move button keeps focus after an item lands at `to` (0-based) in a list of `total`. */
export function moveFocusButton(to: number, total: number, dir: MoveDir): MoveDir {
  if (dir === "up" && to === 0) return "down";
  if (dir === "down" && to === total - 1) return "up";
  return dir;
}

/** Where focus goes after removing the item at `index` from `ids` (the list before removing): next, previous or none. */
export function removeFocusTarget(ids: readonly string[], index: number): string | null {
  return ids[index + 1] ?? ids[index - 1] ?? null;
}

const esc = (s: string) => (typeof CSS !== "undefined" && CSS.escape ? CSS.escape(s) : s.replace(/["\\]/g, "\\$&"));
// After React has committed the new order (a task, not a frame: frames pause in background tabs).
const later = (fn: () => void) => window.setTimeout(fn, 30);
const FOCUSABLE = 'textarea, input, select, button:not([data-move]):not([data-remove]), [tabindex="0"], button';

export function useReorder() {
  const [message, setMessage] = React.useState("");
  const item = (listId: string, id: string) => document.querySelector<HTMLElement>(`[data-reorder="${esc(listId)}"] [data-reorder-item="${esc(id)}"]`);

  const moved = React.useCallback((o: { listId: string; id: string; to: number; total: number; dir: MoveDir; message: string }) => {
    // Clear first so the same sentence twice in a row is read again.
    setMessage("");
    later(() => {
      setMessage(o.message);
      const want = moveFocusButton(o.to, o.total, o.dir);
      const el = item(o.listId, o.id);
      const btn = el?.querySelector<HTMLElement>(`[data-move="${want}"]:not([disabled]):not([aria-disabled="true"])`) ?? el?.querySelector<HTMLElement>("[data-move]");
      btn?.focus();
    });
  }, []);

  const removed = React.useCallback((o: { listId: string; ids: readonly string[]; index: number; fallback?: () => HTMLElement | null; message?: string }) => {
    const target = removeFocusTarget(o.ids, o.index);
    if (o.message) setMessage(o.message);
    later(() => {
      const el = target ? item(o.listId, target) : null;
      const first = el?.querySelector<HTMLElement>(FOCUSABLE);
      (first ?? o.fallback?.() ?? null)?.focus();
    });
  }, []);

  const live = (
    <p className="v2-sr-only" aria-live="polite" role="status">
      {message}
    </p>
  );
  return { moved, removed, live };
}

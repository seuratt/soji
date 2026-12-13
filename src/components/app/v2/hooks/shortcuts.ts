/**
 * Shared rules for the global keyboard shortcuts of the v2 shell (N = Registar, ⌘K = search; APP-513/514).
 * A shortcut never fires on top of another modal layer (sheet, dialog, alert), so it cannot stack layers or steal focus
 * from a form. Pure DOM helpers, unit tested.
 */

// A docked panel (v3 list + detail, `.v2-sheet--dock`) is part of the page, not a modal layer: shortcuts still work beside it.
const MODAL_OPEN =
  '[role="dialog"][data-state="open"]:not(.v2-sheet--dock), [role="alertdialog"][data-state="open"]';

/** An open modal layer other than the ones matching `except` (e.g. the ⌘K itself, so ⌘K can close it). */
export function modalLayerOpen(root: ParentNode = document, except?: string): boolean {
  return [...root.querySelectorAll(MODAL_OPEN)].some((el) => !(except && el.matches(except)));
}

/** The key went to a text field or into a layer/menu/list (where letters must type or navigate, not run shortcuts). */
export function typingTarget(e: Pick<KeyboardEvent, "target">): boolean {
  const t = e.target as HTMLElement | null;
  if (!t || typeof t.closest !== "function") return false;
  if (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName)) return true;
  return !!t.closest('[role="dialog"], [role="alertdialog"], [role="menu"], [role="listbox"]');
}

/** ⌘K / Ctrl+K (not with Alt). */
export function isSearchShortcut(e: Pick<KeyboardEvent, "key" | "metaKey" | "ctrlKey" | "altKey">): boolean {
  return (e.metaKey || e.ctrlKey) && !e.altKey && e.key.toLowerCase() === "k";
}

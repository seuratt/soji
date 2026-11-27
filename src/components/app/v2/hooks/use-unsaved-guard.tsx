"use client";

import * as React from "react";

import { AlertDialog } from "../ui/alert-dialog";
import { useNavigate } from "./use-navigate";
import { cancelNav } from "./nav-event";

export type UnsavedGuardCopy = { title: string; body: string; confirm: string; cancel: string };

/**
 * Pure: should a click on this link be held while a form has unsaved changes? Only plain left clicks on same-origin
 * links that would navigate this tab (no new tab, no download, no modifier, not a same-page anchor).
 */
export function shouldHoldLink(
  a: { href: string; target?: string | null; download?: boolean },
  e: { button: number; metaKey: boolean; ctrlKey: boolean; shiftKey: boolean; altKey: boolean; defaultPrevented: boolean },
  here: string,
): boolean {
  if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return false;
  if ((a.target && a.target !== "_self") || a.download) return false;
  let to: URL;
  let from: URL;
  try {
    to = new URL(a.href, here);
    from = new URL(here);
  } catch {
    return false;
  }
  if (to.origin !== from.origin) return false;
  return to.pathname !== from.pathname || to.search !== from.search;
}

/**
 * Unsaved-changes guard for a page form (APP-532 A QA M2, same rule as the Perfil editor's "Sair sem guardar?"):
 * - closing or reloading the tab asks the browser's own question (`beforeunload`);
 * - a click on an in-app link is held and an AlertDialog asks; "Sair sem guardar" follows the link.
 * The browser Back button is not intercepted (Next's history cannot be paused reliably); the browser keeps the form.
 * Returns the dialog to render.
 */
export function useUnsavedGuard(dirty: boolean, copy: UnsavedGuardCopy): React.ReactNode {
  const nav = useNavigate();
  const [pending, setPending] = React.useState<string | null>(null);

  React.useEffect(() => {
    if (!dirty) return;
    const onUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = "";
    };
    const onClick = (e: MouseEvent) => {
      const a = (e.target as Element | null)?.closest?.("a[href]") as HTMLAnchorElement | null;
      if (!a || !shouldHoldLink({ href: a.href, target: a.getAttribute("target"), download: a.hasAttribute("download") }, e, window.location.href)) return;
      e.preventDefault();
      e.stopPropagation();
      // APP-545: the shell may have seen this click start a navigation; it will not happen now.
      cancelNav();
      setPending(a.href);
    };
    window.addEventListener("beforeunload", onUnload);
    document.addEventListener("click", onClick, true);
    return () => {
      window.removeEventListener("beforeunload", onUnload);
      document.removeEventListener("click", onClick, true);
    };
  }, [dirty]);

  return (
    <AlertDialog
      open={pending != null}
      onOpenChange={(o) => !o && setPending(null)}
      title={copy.title}
      description={copy.body}
      cancelLabel={copy.cancel}
      confirmLabel={copy.confirm}
      onConfirm={() => {
        const to = pending;
        setPending(null);
        if (to) {
          const u = new URL(to);
          nav.push(`${u.pathname}${u.search}${u.hash}`);
        }
      }}
    />
  );
}

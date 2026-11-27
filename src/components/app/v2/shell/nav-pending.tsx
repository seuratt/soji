"use client";

import * as React from "react";
import { createPortal } from "react-dom";
import { usePathname, useSearchParams } from "next/navigation";
import { useDelayedFlag } from "@/components/app/v2/hooks/use-delayed-flag";
import { LoadingStatus, PageSkeleton } from "@/components/app/v2/ui/skeleton";
import { navIntent, routeSkeleton, scopeSkeleton, type NavIntent } from "./nav-pending-logic";

import { NAV_CANCEL_EVENT, NAV_EVENT } from "@/components/app/v2/hooks/nav-event";

type Pending = { intent: Exclude<NavIntent, null>; target: URL; from: string; scopeEl: Element | null } | null;

/** Longest a pending state may last without the URL changing (navigation failed, blocked or cancelled). */
const GIVE_UP_MS = 15_000;

/**
 * APP-545 · page navigation pending for the v2 shell. Watches link clicks (capture phase, before Next's Link handler)
 * and `v2:nav` events; while the next page is on its way, `<main>` gets `data-nav-pending` (the old page dims) and,
 * after 300 ms, an opaque skeleton of the target page covers it. Cleared when the URL changes (the new page committed),
 * on back/forward, or after 15 s. Same-page server tabs (`?tab=`, `?y=`…) only cover `[data-v2-pending-scope]`.
 */
export function useNavPending(base: string, mainRef: React.RefObject<HTMLElement | null>) {
  const pathname = usePathname() ?? "";
  const search = useSearchParams()?.toString() ?? "";
  const [pending, setPending] = React.useState<Pending>(null);

  const begin = React.useCallback(
    (href: string) => {
      let target: URL;
      try {
        target = new URL(href, window.location.href);
      } catch {
        return;
      }
      const intent = navIntent(new URL(window.location.href), target, base);
      if (!intent) return;
      const from = window.location.pathname + window.location.search;
      const scopeEl = intent === "scope" ? (mainRef.current?.querySelector("[data-v2-pending-scope]") ?? null) : null;
      setPending(intent === "scope" && !scopeEl ? { intent: "page", target, from, scopeEl: null } : { intent, target, from, scopeEl });
    },
    [base, mainRef],
  );

  React.useEffect(() => {
    // A click only starts the pending state once every handler had its say: deferred to the next task, and dropped
    // if something held the navigation meanwhile (`cancelNav()`, e.g. the unsaved-changes guard). Next's Link always
    // calls preventDefault, so `defaultPrevented` alone cannot tell a held click from a client navigation.
    let seq = 0;
    const onClick = (ev: MouseEvent) => {
      if (ev.button !== 0 || ev.metaKey || ev.ctrlKey || ev.shiftKey || ev.altKey) return;
      const a = (ev.target as Element | null)?.closest?.("a[href]") as HTMLAnchorElement | null;
      if (!a || a.target === "_blank" || a.hasAttribute("download") || a.dataset.noNavPending !== undefined) return;
      const href = a.href;
      const mine = ++seq;
      window.setTimeout(() => {
        if (mine === seq) begin(href);
      }, 0);
    };
    const onNav = (ev: Event) => {
      const href = (ev as CustomEvent<string>).detail;
      if (typeof href === "string") begin(href);
    };
    const onCancel = () => {
      seq++;
      setPending(null);
    };
    const onPop = () => setPending(null);
    document.addEventListener("click", onClick, true);
    window.addEventListener(NAV_EVENT, onNav);
    window.addEventListener(NAV_CANCEL_EVENT, onCancel);
    window.addEventListener("popstate", onPop);
    return () => {
      document.removeEventListener("click", onClick, true);
      window.removeEventListener(NAV_EVENT, onNav);
      window.removeEventListener(NAV_CANCEL_EVENT, onCancel);
      window.removeEventListener("popstate", onPop);
    };
  }, [begin]);

  React.useEffect(() => {
    if (!pending) return;
    const t = window.setTimeout(() => setPending(null), GIVE_UP_MS);
    return () => window.clearTimeout(t);
  }, [pending]);

  // The new page committed (path or query changed since the click): the pending state no longer applies.
  const here = pathname + (search ? `?${search}` : "");
  return pending && pending.from === here ? pending : null;
}

/** Overlay for `<main>`: the dim marker is set by the caller from `pending`; this renders the skeleton after 300 ms. */
export function NavPendingOverlay({ pending, base, label }: { pending: Pending; base: string; label: string }) {
  const show = useDelayedFlag(pending !== null);
  const pageShown = show && pending?.intent === "page";
  React.useEffect(() => {
    if (pageShown) window.scrollTo({ top: 0 });
  }, [pageShown]);

  const target = pending?.target;
  const scopeEl = pending?.scopeEl ?? null;
  return (
    <>
      <LoadingStatus loading={show} label={label} />
      {show && pending?.intent === "page" && target && (
        <div className="v2-nav-skel" data-slot="v2-nav-skeleton">
          <div className="v2-page">
            <PageSkeleton {...routeSkeleton(target.pathname, target.search, base)} />
          </div>
        </div>
      )}
      {show && pending?.intent === "scope" && target && scopeEl &&
        createPortal(
          <div className="v2-scope-skel" data-slot="v2-scope-skeleton">
            <PageSkeleton header="none" blocks={scopeSkeleton(target.pathname, target.search, base)} />
          </div>,
          scopeEl,
        )}
    </>
  );
}

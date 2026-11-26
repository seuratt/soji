"use client";

import * as React from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { layerHref } from "./url-layer";

/**
 * A layer (Sheet or Dialog) whose open state lives in the URL: `?job=slug`, `?app=12` (PLANO §4.7, APP-507).
 *
 * - `open(id)` pushes a history entry, so the browser back button (and the Android back gesture) closes the layer. With
 *   the layer already open on another id it replaces the entry instead, so back still closes it.
 * - `remove()` drops the parameter without a history entry (a link to an object that does not exist, APP-517 QA I5).
 * - `close()` goes back when this layer created the entry; when the page was opened with the parameter already in
 *   the URL (a link from an email or a notification) it replaces the URL without it, so "back" does not leave the App.
 * - The value is read from the URL, so reloads and shared links open the same layer.
 * - `{ shallow: true }` (APP-517): open and close with `history.pushState` / `back` / `replaceState` instead of the router,
 *   so the layer opens at once, with no server round trip (Next keeps `useSearchParams` in sync with the native history
 *   API). Use it when the page already has the data to start the layer (the job panel opens with the row's data and loads
 *   the rest itself). Without it, the router re-renders the server page on every open and close.
 */
export function useUrlLayer(param: string, opts: { shallow?: boolean } = {}) {
  const shallow = !!opts.shallow;
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const value = params.get(param);
  // How many entries this hook pushed and are still on top of the history stack.
  const pushed = React.useRef(0);

  // Back button or any other navigation that removed the parameter: our entries are gone.
  React.useEffect(() => {
    if (value === null) pushed.current = 0;
  }, [value]);

  const open = React.useCallback(
    (id: string) => {
      // Shallow: read the live URL, not the last render (a view or filter change may still be in Next's transition).
      const search = shallow ? window.location.search : params.toString();
      const currentId = new URLSearchParams(search).get(param);
      if (currentId === id) return;
      const href = layerHref(shallow ? window.location.pathname : pathname, search, param, id);
      // Switching from one object to another while the layer is open replaces the entry (APP-517 QA M5): back still
      // closes the layer instead of walking through every object seen.
      if (currentId !== null) {
        if (shallow) window.history.replaceState(null, "", href);
        else router.replace(href, { scroll: false });
        return;
      }
      pushed.current += 1;
      if (shallow) window.history.pushState(null, "", href);
      else router.push(href, { scroll: false });
    },
    [router, pathname, params, param, shallow],
  );

  const close = React.useCallback(() => {
    const search = shallow ? window.location.search : params.toString();
    if (new URLSearchParams(search).get(param) === null) return;
    if (pushed.current > 0) {
      pushed.current -= 1;
      if (shallow) window.history.back();
      else router.back();
    } else {
      const href = layerHref(shallow ? window.location.pathname : pathname, search, param, null);
      if (shallow) window.history.replaceState(null, "", href);
      else router.replace(href, { scroll: false });
    }
  }, [router, pathname, params, param, shallow]);

  const remove = React.useCallback(() => {
    const search = shallow ? window.location.search : params.toString();
    if (new URLSearchParams(search).get(param) === null) return;
    const href = layerHref(shallow ? window.location.pathname : pathname, search, param, null);
    if (shallow) window.history.replaceState(null, "", href);
    else router.replace(href, { scroll: false });
  }, [router, pathname, params, param, shallow]);

  const onOpenChange = React.useCallback((o: boolean) => (o ? undefined : close()), [close]);

  return { value, isOpen: value !== null, open, close, remove, onOpenChange };
}

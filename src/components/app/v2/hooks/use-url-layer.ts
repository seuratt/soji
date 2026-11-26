"use client";

import * as React from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { layerHref } from "./url-layer";

/**
 * A layer (Sheet or Dialog) whose open state lives in the URL: `?job=slug`, `?app=12` (PLANO §4.7, APP-507).
 *
 * - `open(id)` pushes a history entry, so the browser back button (and the Android back gesture) closes the layer.
 * - `close()` goes back when this layer created the entry; when the page was opened with the parameter already in
 *   the URL (a link from an email or a notification) it replaces the URL without it, so "back" does not leave the App.
 * - The value is read from the URL, so reloads and shared links open the same layer.
 */
export function useUrlLayer(param: string) {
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
      if (params.get(param) === id) return;
      pushed.current += 1;
      router.push(layerHref(pathname, params.toString(), param, id), { scroll: false });
    },
    [router, pathname, params, param],
  );

  const close = React.useCallback(() => {
    if (params.get(param) === null) return;
    if (pushed.current > 0) {
      pushed.current -= 1;
      router.back();
    } else {
      router.replace(layerHref(pathname, params.toString(), param, null), { scroll: false });
    }
  }, [router, pathname, params, param]);

  const onOpenChange = React.useCallback((o: boolean) => (o ? undefined : close()), [close]);

  return { value, isOpen: value !== null, open, close, onOpenChange };
}

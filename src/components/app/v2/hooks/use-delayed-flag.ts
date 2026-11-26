"use client";

import * as React from "react";
import { createDelayedFlag } from "./delayed-flag";

/** `true` only once `isLoading` has stayed true for `delay` ms (default 300). Use it to decide when to show a skeleton. */
export function useDelayedFlag(isLoading: boolean, delay = 300): boolean {
  const [shown, setShown] = React.useState(false);
  const ctl = React.useRef<ReturnType<typeof createDelayedFlag> | null>(null);
  React.useEffect(() => {
    const c = createDelayedFlag(delay, setShown);
    ctl.current = c;
    return () => {
      c.dispose();
      ctl.current = null;
    };
  }, [delay]);
  React.useEffect(() => {
    ctl.current?.set(isLoading);
  }, [isLoading, delay]);
  return isLoading && shown;
}

"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { announceNav } from "./nav-event";

type Opts = { scroll?: boolean };

/**
 * APP-545 · the only way v2 screens navigate in code: `nav.push(href)` / `nav.replace(href)` announce the navigation to
 * the shell (pending state + skeleton of the destination after 300 ms) and then call the Next router. Shallow URL layers
 * use `useUrlLayer` instead. A guard test forbids `router.push`/`router.replace` in v2 screens (whitelist in the test).
 */
export function useNavigate() {
  const router = useRouter();
  return React.useMemo(
    () => ({
      push(href: string, opts?: Opts) {
        announceNav(href);
        router.push(href, opts);
      },
      replace(href: string, opts?: Opts) {
        announceNav(href);
        router.replace(href, opts);
      },
    }),
    [router],
  );
}

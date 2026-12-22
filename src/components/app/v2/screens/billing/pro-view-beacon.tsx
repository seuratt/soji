"use client";

import * as React from "react";
import { usePathname } from "next/navigation";
import { countProView } from "@/app/actions/app-pro-events";
import type { ProViewEvent } from "@/lib/app/pro-funnel-events";

/** Renders nothing: counts once per mount that a paywall step was shown (see lib/app/pro-funnel.ts). */
export function ProViewBeacon({ name }: { name: ProViewEvent }) {
  const locale = (usePathname() ?? "").split("/")[1] ?? "en";
  const sent = React.useRef(false);
  React.useEffect(() => {
    if (sent.current || navigator.webdriver) return;
    sent.current = true;
    void countProView(name, locale).catch(() => undefined);
  }, [name, locale]);
  return null;
}

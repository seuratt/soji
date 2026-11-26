"use client";

import * as React from "react";

/**
 * Frame rule (PLANO_REDESIGN_UX_UI.md §4.2, APP-505): a List or Panel never sits inside another List or Panel.
 * Each frame provides this context; a frame that finds it already set warns once in development.
 */
const FrameContext = React.createContext<string | null>(null);

const warned = new Set<string>();

export function useFrameGuard(kind: "List" | "Panel") {
  const parent = React.useContext(FrameContext);
  if (parent && process.env.NODE_ENV !== "production") {
    const key = `${parent}>${kind}`;
    if (!warned.has(key)) {
      warned.add(key);
      console.warn(`[v2] ${kind} inside ${parent}: only one frame level is allowed (PLANO_REDESIGN_UX_UI.md §4.2).`);
    }
  }
  return parent;
}

export function FrameProvider({ kind, children }: { kind: "List" | "Panel"; children: React.ReactNode }) {
  return <FrameContext.Provider value={kind}>{children}</FrameContext.Provider>;
}

/** Test helper: forget which nestings already warned. */
export function resetFrameWarnings() {
  warned.clear();
}

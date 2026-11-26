"use client";

import { createContext, useContext } from "react";
import type { UiVersion } from "@/lib/app/ui-version";

const UiVersionContext = createContext<UiVersion>("v1");

/** Set once in the App root layout (APP-500). Client components read it with `useUiVersion()`. */
export function UiVersionProvider({ value, children }: { value: UiVersion; children: React.ReactNode }) {
  return <UiVersionContext.Provider value={value}>{children}</UiVersionContext.Provider>;
}

export const useUiVersion = () => useContext(UiVersionContext);

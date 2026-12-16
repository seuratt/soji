"use client";

import * as React from "react";

/**
 * Avi flags for client screens deep in the App (the job panel's apply dialog and "Candidatura registada"), read once by the
 * shell layout on the server. Outside the provider (kit, tests) every flag is off, so screens stay exactly as before.
 */
/** `pushKey`: the VAPID public key when push is usable (avi_push on + keys on the server), else null (fase 5). */
export type AviFlags = { lesson: boolean; pushKey: string | null; social?: boolean };
const Ctx = React.createContext<AviFlags>({ lesson: false, pushKey: null });

export function AviFlagsProvider({ flags, children }: { flags: AviFlags; children: React.ReactNode }) {
  return <Ctx.Provider value={flags}>{children}</Ctx.Provider>;
}

export const useAviFlags = () => React.useContext(Ctx);

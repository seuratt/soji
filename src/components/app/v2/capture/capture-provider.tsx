"use client";

import * as React from "react";
import { CaptureDialog, readLastType, type CapturePreset } from "./capture-dialog";
import { initialType, type CaptureType } from "./capture-logic";

/**
 * "Registar" (quick capture, APP-511 entry point + APP-513 form). `openCapture(type?, preset?)` is available to every v2
 * screen through `useCapture()`: the sidebar button, the floating + on phones, the N shortcut, and screen actions such as
 * "Registar horas" on a platform row (`openCapture("horas", { platform })`). Without a type it opens on the last one used.
 */
export type { CaptureType } from "./capture-logic";
type Ctx = { openCapture: (type?: CaptureType, preset?: CapturePreset) => void };

const CaptureContext = React.createContext<Ctx>({ openCapture: () => {} });

export function useCapture() {
  return React.useContext(CaptureContext);
}

/** true when the key press comes from a field or an open layer, where N must type a letter. */
function typingTarget(e: KeyboardEvent) {
  const t = e.target as HTMLElement | null;
  if (!t) return false;
  if (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName)) return true;
  return !!t.closest('[role="dialog"], [role="alertdialog"], [role="menu"], [role="listbox"]');
}

/** `labels` is kept for the shell API (APP-511); the dialog reads its own copy (copy-capture.ts). */
export function CaptureProvider({ children }: { labels?: unknown; children: React.ReactNode }) {
  const [open, setOpen] = React.useState(false);
  const [type, setType] = React.useState<CaptureType>("ganho");
  const [preset, setPreset] = React.useState<CapturePreset | undefined>(undefined);
  const [asked, setAsked] = React.useState(false);

  const openCapture = React.useCallback((t?: CaptureType, p?: CapturePreset) => {
    setType(initialType(t, readLastType()));
    setAsked(Boolean(t));
    setPreset(p);
    setOpen(true);
  }, []);
  const value = React.useMemo<Ctx>(() => ({ openCapture }), [openCapture]);

  React.useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key.toLowerCase() !== "n" || e.metaKey || e.ctrlKey || e.altKey || e.repeat || typingTarget(e)) return;
      if (document.querySelector('[role="dialog"][data-state="open"], [role="alertdialog"][data-state="open"]')) return;
      e.preventDefault();
      openCapture();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [openCapture]);

  return (
    <CaptureContext.Provider value={value}>
      {children}
      <CaptureDialog open={open} onOpenChange={setOpen} type={type} asked={asked} onTypeChange={setType} preset={preset} />
    </CaptureContext.Provider>
  );
}

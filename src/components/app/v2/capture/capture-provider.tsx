"use client";

import * as React from "react";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogClose } from "../ui/dialog";
import { Button } from "../ui/button";
import { useLayersCopy } from "../hooks/use-layers-copy";

/**
 * "Registar" (quick capture) entry point (APP-511 placeholder; the real form is APP-513).
 * `openCapture(type?)` is available to every v2 screen through `useCapture()`. The sidebar button, the floating + on
 * phones and the N shortcut all call it. APP-513 only replaces the dialog body; the API stays.
 */
export type CaptureType = "ganho" | "horas" | "candidatura" | "lembrete";
type Ctx = { openCapture: (type?: CaptureType, preset?: Record<string, string>) => void };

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

export function CaptureProvider({ labels, children }: { labels: { title: string; soon: string; body: string }; children: React.ReactNode }) {
  const [open, setOpen] = React.useState(false);
  const c = useLayersCopy();
  const value = React.useMemo<Ctx>(() => ({ openCapture: () => setOpen(true) }), []);

  React.useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key.toLowerCase() !== "n" || e.metaKey || e.ctrlKey || e.altKey || e.repeat || typingTarget(e)) return;
      e.preventDefault();
      setOpen(true);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  return (
    <CaptureContext.Provider value={value}>
      {children}
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader closeLabel={c.close}>
            <DialogTitle>{labels.title}</DialogTitle>
          </DialogHeader>
          <DialogDescription>
            <strong>{labels.soon}.</strong> {labels.body}
          </DialogDescription>
          <DialogFooter>
            <DialogClose asChild>
              <Button variant="secondary">{c.close}</Button>
            </DialogClose>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </CaptureContext.Provider>
  );
}

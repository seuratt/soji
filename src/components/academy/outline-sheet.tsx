"use client";

import { useEffect, useRef, useState } from "react";
import { ListTree, X } from "lucide-react";

/** On small screens the course outline opens as a sheet from a button; on large screens it is a fixed column (rendered elsewhere). */
export function OutlineSheet({ label, closeLabel, children }: { label: string; closeLabel: string; children: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  const panel = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("keydown", onKey);
    panel.current?.focus();
    return () => {
      document.body.style.overflow = prev;
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} aria-haspopup="dialog" className="inline-flex min-h-11 items-center gap-2 rounded-full border border-line px-4 text-sm font-medium text-text hover:border-accent/50 focus-visible:outline-2 focus-visible:outline-accent lg:hidden">
        <ListTree className="size-4" aria-hidden />{label}
      </button>
      {open && (
        <div className="fixed inset-0 z-[70] lg:hidden" role="presentation">
          <div className="absolute inset-0 bg-black/60" onClick={() => setOpen(false)} aria-hidden />
          <div ref={panel} tabIndex={-1} role="dialog" aria-modal="true" aria-label={label} className="absolute inset-x-0 bottom-0 max-h-[80vh] overflow-y-auto rounded-t-3xl border border-line bg-paper-soft p-4 pb-8 outline-none">
            <div className="mb-2 flex justify-end"><button type="button" onClick={() => setOpen(false)} aria-label={closeLabel} className="grid size-11 place-items-center rounded-full border border-line text-text-muted hover:text-text"><X className="size-5" aria-hidden /></button></div>
            <div onClick={(e) => (e.target as HTMLElement).closest("a") && setOpen(false)}>{children}</div>
          </div>
        </div>
      )}
    </>
  );
}

"use client";

import { useEffect, useRef } from "react";

/** Frame shared by the popups: backdrop, dialog, close button, Escape, scroll lock and first-field focus. */
export function PopupShell({
  titleId,
  closeLabel,
  onClose,
  focusSelector = "input,button[type=submit],a",
  children,
}: {
  titleId: string;
  closeLabel: string;
  onClose: () => void;
  focusSelector?: string;
  children: React.ReactNode;
}) {
  const dialog = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    dialog.current?.querySelector<HTMLElement>(focusSelector)?.focus();
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  }, [onClose, focusSelector]);

  return (
    <div className="fixed inset-0 z-[80] flex items-end justify-center sm:items-center sm:p-6" role="presentation">
      <div className="absolute inset-0 bg-black/60" onClick={onClose} aria-hidden />
      <div
        ref={dialog}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className="relative w-full max-w-xl rounded-t-3xl border border-line bg-paper-soft p-6 shadow-2xl sm:rounded-3xl sm:p-10"
      >
        <button
          type="button"
          onClick={onClose}
          aria-label={closeLabel}
          className="absolute right-3 top-3 flex size-11 items-center justify-center rounded-full border border-line text-text-muted transition-colors hover:text-text"
        >
          ✕
        </button>
        {children}
      </div>
    </div>
  );
}

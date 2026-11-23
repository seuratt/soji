"use client";

import { useEffect, useRef, useState } from "react";
import { Link } from "@/i18n/navigation";
import { cn } from "@/lib/utils";

export type FilterItem = { href: string; label: string; count?: number; active?: boolean };

/**
 * One facet as a dropdown (desktop) / bottom sheet (mobile). The links are always in the DOM
 * (hidden via the `hidden` attribute, not unmounted), so crawlers still see every facet URL.
 */
export function FilterMenu({
  label,
  closeLabel,
  items,
  up = false,
}: {
  label: string;
  closeLabel: string;
  items: FilterItem[];
  /** Open upwards on desktop (for bars at the bottom of a page). */
  up?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const activeItem = items.find((i) => i.active);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent | TouchEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", onDown);
    document.addEventListener("touchstart", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("touchstart", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <div ref={ref} className="relative shrink-0">
      <button
        type="button"
        aria-expanded={open}
        aria-haspopup="true"
        onClick={() => setOpen((v) => !v)}
        className={cn(
          "inline-flex items-center gap-2 rounded-full border px-4 py-2 text-sm transition-colors",
          activeItem || open
            ? "border-accent bg-accent-soft font-semibold text-accent-strong"
            : "border-line text-text-muted hover:border-accent/50 hover:text-text",
        )}
      >
        <span>{activeItem ? activeItem.label : label}</span>
        <svg
          viewBox="0 0 20 20"
          className={cn("size-4 transition-transform", open && "rotate-180")}
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
          aria-hidden
        >
          <path d="m5 8 5 5 5-5" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </button>

      {open && <div className="fixed inset-0 z-[60] bg-black/60 sm:hidden" aria-hidden />}

      <div
        hidden={!open}
        className={cn(
          "z-[70] border border-line bg-paper-soft shadow-2xl",
          // mobile: bottom sheet
          "fixed inset-x-0 bottom-0 max-h-[75svh] overflow-y-auto rounded-t-3xl p-4 pb-8",
          // desktop: dropdown under the button
          "sm:absolute sm:inset-x-auto sm:left-0 sm:max-h-[60vh] sm:w-[min(90vw,34rem)] sm:rounded-2xl sm:p-3",
          up ? "sm:bottom-full sm:top-auto sm:mb-2" : "sm:bottom-auto sm:top-full sm:mt-2",
        )}
      >
        <div className="mb-3 flex items-center justify-between sm:hidden">
          <span className="text-sm font-semibold text-text">{label}</span>
          <button
            type="button"
            onClick={() => setOpen(false)}
            aria-label={closeLabel}
            className="rounded-full border border-line px-3 py-1 text-sm text-text-muted"
          >
            ✕
          </button>
        </div>
        <ul className={cn("grid gap-1", items.length > 8 ? "sm:grid-cols-2" : "sm:grid-cols-1")}>
          {items.map((item) => (
            <li key={item.href}>
              <Link
                href={item.href}
                onClick={() => setOpen(false)}
                className={cn(
                  "flex items-center justify-between gap-3 rounded-xl px-3 py-2.5 text-sm transition-colors",
                  item.active
                    ? "bg-accent-soft font-semibold text-accent-strong"
                    : "text-text-muted hover:bg-white/5 hover:text-text",
                )}
              >
                <span>{item.label}</span>
                {item.count !== undefined && <span className="text-xs opacity-70">{item.count}</span>}
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

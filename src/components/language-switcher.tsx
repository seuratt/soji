"use client";

import { useLocale } from "next-intl";
import { useState } from "react";
import { usePathname, useRouter } from "@/i18n/navigation";
import { routing } from "@/i18n/routing";
import { LOCALE_LABELS } from "@/i18n/config";
import { cn } from "@/lib/utils";

const LABELS: Record<string, string> = LOCALE_LABELS;

export function LanguageSwitcher({ variant = "light" }: { variant?: "light" | "dark" }) {
  const locale = useLocale();
  const pathname = usePathname();
  const router = useRouter();
  const [open, setOpen] = useState(false);

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        onBlur={() => setTimeout(() => setOpen(false), 120)}
        className={cn(
          "flex items-center gap-1 rounded-full border px-3 py-1.5 text-sm font-medium transition-colors",
          variant === "dark"
            ? "border-white/15 text-text-inverse hover:border-white/30"
            : "border-line text-text hover:border-text-muted",
        )}
      >
        {LABELS[locale]}
        <svg width="10" height="6" viewBox="0 0 10 6" fill="none" className="opacity-60">
          <path d="M1 1l4 4 4-4" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
        </svg>
      </button>
      {open && (
        <div className="absolute right-0 z-50 mt-2 w-28 overflow-hidden rounded-xl border border-line bg-paper shadow-lg">
          {routing.locales.map((l) => (
            <button
              key={l}
              type="button"
              onMouseDown={() => router.replace(pathname, { locale: l })}
              className={cn(
                "block w-full px-3 py-2 text-left text-sm hover:bg-paper-soft",
                l === locale ? "font-semibold text-accent-strong" : "text-text",
              )}
            >
              {LABELS[l]}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

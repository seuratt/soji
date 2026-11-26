"use client";

import Link from "next/link";
import { useCallback, useState, type MouseEvent } from "react";
import { Check, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { dailyCents, eurFromCents, hideProGateToday, skipProGate } from "@/lib/pro/gate-storage";
import type { JOBS_COPY } from "@/lib/app/copy-jobs";

type G = (typeof JOBS_COPY)["en"]["proGate"];

/**
 * SOJI Pro popup on "Open the listing" for free accounts in the App (spec POPUP_PRO_CANDIDATAR_2026-11-26). Same rules as on the
 * site: every click, never blocks (closing it opens the listing), "Don't show again today". The primary action is the plan page.
 */
export function useAppProGate(opts: { monthCents: number | null; billingHref: string; copy: G; locale: string }) {
  const [open, setOpen] = useState<{ title: string; go: () => void } | null>(null);
  const intercept = useCallback(
    (e: MouseEvent, title: string, go: () => void) => {
      if (opts.monthCents == null || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || skipProGate()) return;
      e.preventDefault();
      setOpen({ title, go });
    },
    [opts.monthCents],
  );
  const proceed = () => {
    const go = open?.go;
    setOpen(null);
    go?.();
  };
  const c = opts.copy;
  const dialog =
    open && opts.monthCents != null ? (
      <Dialog open onOpenChange={(o) => !o && proceed()}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <p className="flex items-center gap-1.5 text-xs font-medium text-brand">
              <Sparkles className="size-3.5" aria-hidden /> SOJI Pro
            </p>
            <DialogTitle>{c.title}</DialogTitle>
            <DialogDescription>{c.body.replace("{job}", open.title)}</DialogDescription>
          </DialogHeader>
          <ul className="grid gap-1.5 text-sm">
            {c.points.map((p) => (
              <li key={p} className="flex items-start gap-2">
                <Check className="mt-0.5 size-4 shrink-0 text-brand" aria-hidden />
                {p}
              </li>
            ))}
          </ul>
          <div>
            <p className="text-lg font-semibold tabular-nums">{c.perDay.replace("{price}", eurFromCents(dailyCents(opts.monthCents), opts.locale, 2))}</p>
            <p className="text-sm text-foreground/80">{c.terms.replace("{month}", eurFromCents(opts.monthCents, opts.locale, 0))}</p>
          </div>
          <div className="grid gap-2">
            <Button asChild className="h-11 bg-brand-button text-white hover:bg-brand-button/90">
              <Link href={`${opts.billingHref}?src=apply`}>{c.primary}</Link>
            </Button>
            <Button variant="outline" className="h-11" onClick={proceed}>
              {c.continue}
            </Button>
            <button
              type="button"
              onClick={() => {
                hideProGateToday();
                proceed();
              }}
              className="min-h-9 text-xs text-muted-foreground underline underline-offset-2 hover:text-foreground"
            >
              {c.hideToday}
            </button>
          </div>
        </DialogContent>
      </Dialog>
    ) : null;
  return { intercept, dialog };
}

"use client";

import * as React from "react";
import { ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";
import { StatusDot, type StatusDotTone } from "./count-filters";

/**
 * Collapsible group of rows (APP-519, Candidaturas grouped by stage): a header button (13/600 upper case, tracking
 * .05em, optional stage dot, count, chevron that turns 90° when collapsed in `--v2-dur-base`) above its content,
 * normally a `List`. The header is a real `<button aria-expanded aria-controls>`; collapsed content leaves the DOM.
 * Controlled (`open` + `onOpenChange`); the screen decides where to remember it.
 */
export function RowGroup({
  label,
  count,
  dot,
  open,
  onOpenChange,
  headingLevel = 2,
  className,
  children,
}: {
  label: string;
  count?: number;
  dot?: StatusDotTone;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  headingLevel?: 2 | 3;
  className?: string;
  children: React.ReactNode;
}) {
  const id = React.useId();
  const H = `h${headingLevel}` as "h2" | "h3";
  return (
    <section className={cn("v2-rgroup", className)} data-slot="v2-row-group" data-open={open ? "" : undefined}>
      <H className="v2-rgroup-h">
        <button type="button" className="v2-rgroup-btn" aria-expanded={open} aria-controls={`${id}c`} onClick={() => onOpenChange(!open)}>
          <ChevronDown className="v2-rgroup-chev" aria-hidden />
          {dot && <StatusDot tone={dot} size="md" />}
          <span className="v2-rgroup-label">{label}</span>
          {count != null && <span className="v2-rgroup-n num">{count}</span>}
        </button>
      </H>
      <div id={`${id}c`} hidden={!open}>
        {open ? children : null}
      </div>
    </section>
  );
}

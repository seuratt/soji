"use client";

import * as React from "react";
import { ChevronDown, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "./button";
import { Checkbox } from "./checkbox";

/**
 * Filter panel parts (APP-553, Vagas): the pieces of a panel of filters with sections. The panel itself is a `Sheet`
 * (right side on wide screens, full screen on phones), so the layer, focus trap, Esc and back button come from there.
 *
 * - `FilterSection`: a section that folds (heading `h3` with a 44 px button, `aria-expanded`), with how many of its
 *   options are on. Folded, its options leave the DOM.
 * - `FilterOption`: one choice as a labelled checkbox (the whole row is the target, 44 px) with its count on the right.
 *   The count is part of the label, so a screen reader reads "Portugal, 120". A zero-count option stays (it explains why the
 *   list would be empty) but reads quieter.
 * - `FilterChips`: the active filters above the list, each a button that removes it ("Tirar o filtro Portugal"), and
 *   "Limpar filtros" at the end. After a removal the caller moves focus (to the next chip, or the Filtros button).
 */
export function FilterSection({ title, active = 0, activeLabel = "{n}", defaultOpen = true, children, className }: { title: string; active?: number; /** Screen-reader words for the count ("{n} ativos"), so the heading does not read "País2" (QA M2). */ activeLabel?: string; defaultOpen?: boolean; children: React.ReactNode; className?: string }) {
  const [open, setOpen] = React.useState(defaultOpen);
  const id = React.useId();
  return (
    <section className={cn("v2-fsec", className)} data-slot="v2-filter-section" data-open={open ? "" : undefined}>
      <h3 className="v2-fsec-h">
        <button type="button" className="v2-fsec-btn" aria-expanded={open} aria-controls={`${id}c`} onClick={() => setOpen(!open)}>
          <span className="v2-fsec-t">{title}</span>
          {active > 0 && (
            <>
              <span className="v2-fsec-n num" aria-hidden="true">{active}</span>
              <span className="sr-only">, {activeLabel.replace("{n}", String(active))}</span>
            </>
          )}
          <ChevronDown className="v2-fsec-chev" aria-hidden />
        </button>
      </h3>
      <div id={`${id}c`} className="v2-fsec-b" hidden={!open}>
        {open ? children : null}
      </div>
    </section>
  );
}

export function FilterOption({ label, count, checked, onCheckedChange, hint }: { label: React.ReactNode; count?: number | string | null; checked: boolean; onCheckedChange: (on: boolean) => void; hint?: React.ReactNode }) {
  const zero = count === 0 && !checked;
  return (
    <div className="v2-fopt" data-slot="v2-filter-option" data-zero={zero ? "" : undefined}>
      <Checkbox
        checked={checked}
        onCheckedChange={(v) => onCheckedChange(v === true)}
        label={
          <span className="v2-fopt-l">
            <span className="v2-fopt-t">
              {label}
              {hint && <span className="v2-fopt-hint">{hint}</span>}
            </span>
            {count != null && count !== "" && (
              <span className="v2-fopt-n num">
                <span className="sr-only">, </span>
                {count}
              </span>
            )}
          </span>
        }
      />
    </div>
  );
}

/** A group heading inside a section ("Sem visto para ti" / "Precisas de visto" in the country list). */
export function FilterSubhead({ children }: { children: React.ReactNode }) {
  return <p className="v2-fsub v2-caption">{children}</p>;
}

export type FilterChipItem = { key: string; label: string };

export function FilterChips({ items, onRemove, onClear, ariaLabel, removeLabel, clearLabel }: { items: FilterChipItem[]; onRemove: (key: string, index: number) => void; onClear: () => void; ariaLabel: string; removeLabel: (label: string) => string; clearLabel: string }) {
  if (!items.length) return null;
  return (
    <div className="v2-fchips" data-slot="v2-filter-chips">
      <ul className="v2-fchips-list" aria-label={ariaLabel}>
        {items.map((it, i) => (
          <li key={it.key}>
            <button type="button" className="v2-fchip" data-chip={it.key} aria-label={removeLabel(it.label)} onClick={() => onRemove(it.key, i)}>
              <span className="v2-fchip-l">{it.label}</span>
              <X aria-hidden="true" />
            </button>
          </li>
        ))}
      </ul>
      <Button variant="link" size="sm" onClick={onClear} data-chips-clear="">
        {clearLabel}
      </Button>
    </div>
  );
}

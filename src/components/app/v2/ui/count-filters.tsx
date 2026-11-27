"use client";

import * as React from "react";
import { cn } from "@/lib/utils";
import { useEdgeFade } from "../hooks/use-edge-fade";

/**
 * Colour dot of a pipeline stage (APP-519): 8 px (10 in group headers), decorative, from the `--v2-st-*` tokens.
 * `closed` uses fg-3 for the closed outcomes. `brand` and `success` mark non-stage events (Hoje › Esta semana, APP-522:
 * "Vagas para ti" and expected payments). `cat-*` are the calendar categories the person colours themselves (APP-532,
 * `--v2-cat-*`). Always beside a text: colour never carries meaning alone.
 */
export type CategoryDotTone = "cat-indigo" | "cat-sky" | "cat-emerald" | "cat-amber" | "cat-rose" | "cat-violet" | "cat-slate" | "cat-orange";
export type StatusDotTone = "guardada" | "candidatada" | "teste" | "entrevista" | "oferta" | "trabalhar" | "closed" | "brand" | "success" | CategoryDotTone;

const CATEGORY_DOTS = ["indigo", "sky", "emerald", "amber", "rose", "violet", "slate", "orange"] as const;
/** A palette key from the calendar ("sky") → its dot tone ("cat-sky"); unknown keys fall back to slate. */
export function categoryDot(key: string | null | undefined): CategoryDotTone {
  return (CATEGORY_DOTS as readonly string[]).includes(key ?? "") ? (`cat-${key}` as CategoryDotTone) : "cat-slate";
}

export function StatusDot({ tone, size = "sm", className }: { tone: StatusDotTone; size?: "sm" | "md"; className?: string }) {
  return <span aria-hidden className={cn("v2-sdot", `v2-sdot--${tone}`, size === "md" && "v2-sdot--md", className)} data-slot="v2-sdot" />;
}

export type CountFilterItem<K extends string = string> = { key: K; label: string; count: number; dot?: StatusDotTone };
export type CountFiltersForce = "hover" | "press" | "focus";

/**
 * Count filters (APP-519, Candidaturas funnel): one frameless strip of toggles, each a number (20/26) over a label with
 * an optional stage dot, separated by hairline dividers. Each item is a toggle button (`aria-pressed`); pressing the
 * pressed one clears the filter (`onChange(null)`). No borders of its own (Lead review: no cards above the List).
 * - Narrow screens: internal horizontal scroll with the library edge fade; items keep a minimum width; 52 px tall.
 * - States: hover (layer-hover), pressed (scale .98, layer-press), focus ring, on (brand-soft, brand text).
 */
export function CountFilters<K extends string>({
  items,
  value,
  onChange,
  ariaLabel,
  force,
  className,
}: {
  items: CountFilterItem<K>[];
  value: K | null;
  onChange: (key: K | null) => void;
  ariaLabel: string;
  /** Kit and screenshot bank only: draws a state on the first tile. */
  force?: CountFiltersForce;
  className?: string;
}) {
  const ref = React.useRef<HTMLDivElement>(null);
  const fade = useEdgeFade(ref, items.length);
  return (
    <div ref={ref} role="group" aria-label={ariaLabel} className={cn("v2-cfilters v2-edge-fade", className)} data-fade={fade} data-slot="v2-count-filters">
      {items.map((it, i) => {
        const on = value === it.key;
        return (
          <button
            key={it.key}
            type="button"
            className="v2-cfilter"
            aria-pressed={on}
            data-force={i === 0 ? force : undefined}
            onClick={() => onChange(on ? null : it.key)}
          >
            {/* Label first in the DOM, so the name reads "Guardada 3" (QA M6) and matches the visible text (WCAG 2.5.3);
                the number is drawn on top with column-reverse. */}
            <span className="v2-cfilter-l">
              {it.dot && <StatusDot tone={it.dot} />}
              {it.label}
            </span>
            <b className="v2-cfilter-n num"> {it.count}</b>
          </button>
        );
      })}
    </div>
  );
}

"use client";

import * as React from "react";
import { cn } from "@/lib/utils";

export type BarItem = {
  key: string;
  /** Short label under the bar ("set", "out", "nov"). */
  label: string;
  value: number;
  /** The exact value as read by people ("1 592,67 €"): tooltip and the chart's summary. */
  valueText: string;
  /** Highlight (brand) — the current period. */
  current?: boolean;
};

/** Text summary for the chart's accessible name: "Recebido nos últimos meses: set 100,00 €, out 200,00 €." */
export function barChartSummary(title: string, items: Pick<BarItem, "label" | "valueText">[]): string {
  return `${title}: ${items.map((i) => `${i.label} ${i.valueText}`).join(", ")}.`;
}

/**
 * BarChart (APP-526): a small vertical bar chart for a short series (up to ~12 periods), e.g. "Últimos meses" in Dinheiro.
 * The whole chart is one image for assistive technology (`role="img"` + a text summary with every value); each bar shows the
 * exact value as a tooltip (`title`). Bars grow from the baseline on first paint (motion token; reduced motion: no growth).
 * The current period is brand, the rest surface-3. No axes, no gridlines: it shows the shape, the numbers are in the summary.
 */
export function BarChart({ items, ariaLabel, className, height = 120 }: { items: BarItem[]; ariaLabel: string; className?: string; height?: number }) {
  const max = Math.max(1, ...items.map((i) => (i.value > 0 ? i.value : 0)));
  return (
    <div className={cn("v2-bars", className)} role="img" aria-label={ariaLabel} style={{ "--v2-bars-h": `${height}px` } as React.CSSProperties}>
      {items.map((i) => (
        <div key={i.key} className="v2-bars-col" title={`${i.label} · ${i.valueText}`} aria-hidden>
          <i className="v2-bars-bar" data-current={i.current ? "" : undefined} style={{ height: `${Math.max(i.value > 0 ? 3 : 0, (Math.max(0, i.value) / max) * 100)}%` }} />
          <span className="v2-bars-label">{i.label}</span>
        </div>
      ))}
    </div>
  );
}

"use client";

import * as React from "react";
import { cn } from "@/lib/utils";

export type BarItem = {
  key: string;
  /** Short label under the bar ("set", "out", "nov"). */
  label: string;
  value: number;
  /** The exact value as read by people ("1 592,67 €"): tooltip, the bar's name and the chart's summary. */
  valueText: string;
  /** Highlight (brand) — the current period. */
  current?: boolean;
};

/** Text summary for the chart's accessible name: "Recebido nos últimos meses: set 100,00 €, out 200,00 €." */
export function barChartSummary(title: string, items: Pick<BarItem, "label" | "valueText">[]): string {
  return `${title}: ${items.map((i) => `${i.label} ${i.valueText}`).join(", ")}.`;
}

/** Next bar index for a key in the roving focus (Arrow keys, Home, End), or null when the key does nothing. */
export function barKeyTarget(key: string, index: number, count: number): number | null {
  if (count <= 0) return null;
  if (key === "ArrowRight" || key === "ArrowDown") return Math.min(count - 1, index + 1);
  if (key === "ArrowLeft" || key === "ArrowUp") return Math.max(0, index - 1);
  if (key === "Home") return 0;
  if (key === "End") return count - 1;
  return null;
}

/**
 * BarChart (APP-526): a small vertical bar chart for a short series (up to ~12 periods), e.g. "Últimos meses" in Dinheiro.
 * - The chart is a group named with a text summary of every value (`barChartSummary`).
 * - Each bar is reachable by keyboard and touch (APP-526 QA M2): one tab stop (the current period, or the last), Arrow keys /
 *   Home / End move between bars, and the focused or hovered bar shows its exact value in a visible label above it. Each bar
 *   is named "set 1 592,67 €".
 * - Bars grow from the baseline on first paint (motion token; reduced motion: no growth). Current period brand, rest surface-3.
 *   No axes, no gridlines.
 */
export function BarChart({ items, ariaLabel, className, height = 120 }: { items: BarItem[]; ariaLabel: string; className?: string; height?: number }) {
  const max = Math.max(1, ...items.map((i) => (i.value > 0 ? i.value : 0)));
  const initial = Math.max(0, items.findIndex((i) => i.current) >= 0 ? items.findIndex((i) => i.current) : items.length - 1);
  const [active, setActive] = React.useState(initial);
  const refs = React.useRef<(HTMLDivElement | null)[]>([]);
  const onKey = (e: React.KeyboardEvent, i: number) => {
    const next = barKeyTarget(e.key, i, items.length);
    if (next == null) return;
    e.preventDefault();
    setActive(next);
    refs.current[next]?.focus();
  };
  return (
    <div className={cn("v2-bars", className)} role="group" aria-label={ariaLabel} style={{ "--v2-bars-h": `${height}px` } as React.CSSProperties}>
      {items.map((it, i) => (
        <div
          key={it.key}
          ref={(el) => {
            refs.current[i] = el;
          }}
          className="v2-bars-col"
          role="img"
          aria-label={`${it.label} ${it.valueText}`}
          tabIndex={i === active ? 0 : -1}
          onFocus={() => setActive(i)}
          onKeyDown={(e) => onKey(e, i)}
        >
          <span className="v2-bars-track">
            <span className="v2-bars-tip num" aria-hidden>
              {it.valueText}
            </span>
            <i className="v2-bars-bar" data-current={it.current ? "" : undefined} style={{ height: `${Math.max(it.value > 0 ? 3 : 0, (Math.max(0, it.value) / max) * 100)}%` }} />
          </span>
          <span className="v2-bars-label" aria-hidden>
            {it.label}
          </span>
        </div>
      ))}
    </div>
  );
}

"use client";

import * as React from "react";
import Link from "next/link";
import { cn } from "@/lib/utils";
import { useCountUp } from "../hooks/use-count-up";

export type StatItem = {
  label: string;
  /** A number counts when it changes (useCountUp); a string is shown as is. */
  value: number | string;
  format?: (n: number) => string;
  sub?: React.ReactNode;
  href?: string;
  onClick?: () => void;
  /** 0–100, drawn as a thin brand bar under the value (decorative; the value is in the name). */
  progress?: number;
  /** Optional description read after the name, e.g. "80 % da meta". */
  progressLabel?: string;
  /** Kit and screenshot bank only. */
  force?: "hover" | "press" | "focus";
};

function StatValue({ value, format }: { value: number | string; format?: (n: number) => string }) {
  const counted = useCountUp(typeof value === "number" ? value : 0, format ? { format } : undefined);
  return <span className="v2-stat-value num">{typeof value === "number" ? counted : value}</span>;
}

function Stat({ item }: { item: StatItem }) {
  const interactive = Boolean(item.href || item.onClick);
  const descId = React.useId();
  const pct = item.progress == null ? null : Math.max(0, Math.min(100, item.progress));
  const inner = (
    <>
      <span className="v2-stat-label">{item.label}</span>
      <StatValue value={item.value} format={item.format} />
      {item.sub != null && <span className="v2-stat-sub">{item.sub}</span>}
      {pct != null && (
        // Decorative: the name already has label + value + sub. Scaled, so it transitions when the value changes.
        <span className="v2-stat-bar" aria-hidden>
          <i style={{ transform: `scaleX(${pct / 100})` }} />
        </span>
      )}
      {item.progressLabel && (
        // hidden: kept out of the button's name, still read as its description (aria-describedby uses hidden nodes).
        <span id={descId} hidden>
          {item.progressLabel}
        </span>
      )}
    </>
  );
  const common = {
    className: "v2-stat",
    "data-interactive": interactive ? "" : undefined,
    "data-force": item.force,
    "aria-describedby": interactive && item.progressLabel ? descId : undefined,
  };
  if (item.href) return <Link href={item.href} {...common}>{inner}</Link>;
  if (item.onClick) return <button type="button" {...common} onClick={item.onClick}>{inner}</button>;
  return <div {...common}>{inner}</div>;
}

/**
 * StatStrip (§6 Hoje): up to 3 numbers in a single frame with vertical dividers; no frame per number. Each item links
 * to its screen when it has `href`. Below 560 px of App width it reflows to 2 + 1 (the last one takes the full row).
 */
export function StatStrip({ items, className, "aria-label": ariaLabel }: { items: StatItem[]; className?: string; "aria-label"?: string }) {
  return (
    <div className={cn("v2-stats", className)} style={{ "--v2-stats-n": items.length } as React.CSSProperties} data-slot="v2-stat-strip" role="group" aria-label={ariaLabel}>
      {items.map((it, i) => (
        <Stat key={i} item={it} />
      ))}
    </div>
  );
}

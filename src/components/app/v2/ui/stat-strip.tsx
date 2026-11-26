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
  /** 0–100, drawn as a thin brand bar under the value. */
  progress?: number;
  /** Kit and screenshot bank only. */
  force?: "hover" | "press" | "focus";
};

function StatValue({ value, format }: { value: number | string; format?: (n: number) => string }) {
  const counted = useCountUp(typeof value === "number" ? value : 0, format ? { format } : undefined);
  return <span className="v2-stat-value num">{typeof value === "number" ? counted : value}</span>;
}

function Stat({ item }: { item: StatItem }) {
  const interactive = Boolean(item.href || item.onClick);
  const inner = (
    <>
      <span className="v2-stat-label">{item.label}</span>
      <StatValue value={item.value} format={item.format} />
      {item.sub != null && <span className="v2-stat-sub">{item.sub}</span>}
      {item.progress != null && (
        <span className="v2-stat-bar" role="progressbar" aria-label={item.label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(Math.max(0, Math.min(100, item.progress)))}>
          <i style={{ width: `${Math.max(0, Math.min(100, item.progress))}%` }} />
        </span>
      )}
    </>
  );
  const common = { className: "v2-stat", "data-interactive": interactive ? "" : undefined, "data-force": item.force };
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

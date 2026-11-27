"use client";

import * as React from "react";
import Link from "next/link";
import { Button } from "./button";
import { cn } from "@/lib/utils";

/**
 * Banner (APP-523, PLANO §7): one strip in brand-soft, radius 14, for the one thing a page asks first (the free plan's
 * set-up on Hoje). Icon tile, a label line, an optional progress bar and one primary action (it is the page's primary,
 * so nothing else on the page is a filled indigo button while it shows). Not a card: no shadow, no border, no nesting.
 */
export function Banner({
  icon,
  title,
  progress,
  progressLabel,
  action,
  className,
  "aria-label": ariaLabel,
}: {
  icon: React.ReactNode;
  title: React.ReactNode;
  /** 0–100; draws a bar under the title. */
  progress?: number;
  /** Accessible text of the bar ("3 de 5 passos"). */
  progressLabel?: string;
  action?: { label: string; href?: string; onClick?: () => void };
  className?: string;
  "aria-label"?: string;
}) {
  const pct = progress == null ? null : Math.max(0, Math.min(100, progress));
  return (
    <section className={cn("v2-banner", className)} aria-label={ariaLabel}>
      <span className="v2-banner-icon" aria-hidden="true">
        {icon}
      </span>
      <div className="v2-banner-body">
        <p className="v2-label">{title}</p>
        {pct != null && (
          <span className="v2-banner-bar" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct} aria-label={progressLabel}>
            <i style={{ transform: `scaleX(${pct / 100})` }} />
          </span>
        )}
      </div>
      {action &&
        (action.href ? (
          <Button asChild>
            <Link href={action.href}>{action.label}</Link>
          </Button>
        ) : (
          <Button onClick={action.onClick}>{action.label}</Button>
        ))}
    </section>
  );
}

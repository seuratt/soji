import * as React from "react";
import { cn } from "@/lib/utils";
import type { MatchLevel as Level } from "@/lib/app/onda-a";

/**
 * MatchLevel (Onda A, 2026-12-13): the free plan's match on a role — the level in words ("Forte", "Bom", "Fraco") in the
 * same colours as FitScore's bands (strong = success, good = brand, weak = neutral), never a number. With `locked` a small
 * lock follows and `lockedLabel` tells screen readers what Pro adds (the exact %, why and what is missing). The word is
 * always written, so the level never depends on colour alone. Honest lock: no blurred or fake %.
 * Test 13/12 (Pedro): no visible padlock any more: it read as "this job is locked". What Pro adds stays in the tooltip and
 * for screen readers.
 */
export function MatchLevel({ level, text, label, locked, lockedLabel, className }: { level: Level; text: string; label: string; locked?: boolean; lockedLabel?: string; className?: string }) {
  return (
    <span className={cn("v2-mlevel", `v2-mlevel--${level}`, className)} data-slot="v2-match-level" data-level={level} title={locked ? lockedLabel : undefined}>
      <span aria-hidden>{text}</span>
      <span className="sr-only">{locked && lockedLabel ? `${label}. ${lockedLabel}` : label}</span>
    </span>
  );
}

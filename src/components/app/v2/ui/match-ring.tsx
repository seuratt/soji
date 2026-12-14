import * as React from "react";
import { cn } from "@/lib/utils";

/**
 * MatchRing (Pedro 2026-12-14): the profile ↔ role match as a ring filled to the %, the number in the middle. Three states:
 *
 * - open (paid): `value` 0–100, coloured by FitScore's band (`band`); FitScore renders this shape.
 * - locked (free plan with a match): the whole ring and its number blurred, a fixed decorative fill and a placeholder number:
 *   the real % never reaches the browser, so nothing can be uncovered. Screen readers hear `label` (what Pro adds).
 * - empty (no CV yet): the track only and a blurred "?", with `label` saying how to get a match.
 *
 * Sizes: "sm" 32 px (rows), "md" 48 px (panel heading). The ring is drawn with an SVG circle (r 15.5 in a 36 box, so the
 * circumference is ~97.4 and `pathLength` 100 lets the fill be the % directly).
 */
export type RingSize = "sm" | "md";

export function RingShape({ fill, children, className, size = "sm", style, ref, ...rest }: { fill: number; children?: React.ReactNode; className?: string; size?: RingSize; ref?: React.Ref<HTMLSpanElement> } & React.HTMLAttributes<HTMLSpanElement>) {
  const p = Math.max(0, Math.min(100, fill));
  return (
    <span ref={ref} className={cn("v2-mring", `v2-mring--${size}`, className)} style={{ ...style, "--v2-mring-p": p } as React.CSSProperties} {...rest}>
      <svg viewBox="0 0 36 36" aria-hidden className="v2-mring-svg">
        <circle className="v2-mring-track" cx="18" cy="18" r="15.5" pathLength={100} />
        <circle className="v2-mring-bar" cx="18" cy="18" r="15.5" pathLength={100} strokeDasharray={`${p} 100`} />
      </svg>
      {children}
    </span>
  );
}

/** Free plan: the ring with the % blurred. `label` is read instead (e.g. "O % exato vem com o SOJI Pro"). */
export function MatchRingLocked({ label, size = "sm", className }: { label: string; size?: RingSize; className?: string }) {
  return (
    <RingShape fill={68} size={size} className={cn("v2-mring--locked", className)} data-slot="v2-match-ring" data-state="locked" title={label}>
      <span className="v2-mring-num" aria-hidden>
        {size === "md" ? "88 %" : "88"}
      </span>
      <span className="sr-only">{label}</span>
    </RingShape>
  );
}

/** No CV yet: the empty track and a blurred "?". */
export function MatchRingEmpty({ label, size = "md", className }: { label: string; size?: RingSize; className?: string }) {
  return (
    <RingShape fill={0} size={size} className={cn("v2-mring--empty", className)} data-slot="v2-match-ring" data-state="empty">
      <span className="v2-mring-num" aria-hidden>
        ?
      </span>
      <span className="sr-only">{label}</span>
    </RingShape>
  );
}

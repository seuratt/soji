"use client";

import * as React from "react";
import { Tooltip as TooltipPrimitive } from "radix-ui";
import { cn } from "@/lib/utils";
import { fitBand, type FitBand } from "@/lib/app/fit-band";
import { useOncePerSession } from "../hooks/use-once-per-session";
import { RingShape, type RingSize } from "./match-ring";

/** The shown value: rounded and kept within 0–100. */
export const fitScoreValue = (score: number) => (Number.isFinite(score) ? Math.max(0, Math.min(100, Math.round(score))) : 0);

/**
 * FitScore (APP-551): the compatibility % of a role, in place of the eligibility tick on a fit's row and next to "Porque
 * te serve" in the panel. A 28 px pill with the number ("92 %", `text`) coloured by band: very high ≥ 85 (success), high
 * 70–84 (brand), medium (neutral). The number is always written, so the band never depends on colour alone. Screen
 * readers read `label` ("Compatibilidade 92 %"); pointer users get `tip` ("Compatibilidade muito alta · 92 %") in a
 * tooltip. `inline`: no tooltip and no row-control marker (inside a heading).
 *
 * Motion M9 ("encaixa"): with `motionKey` (e.g. "fit:<slug>") the first time the pill is on screen in the session it
 * settles in, the number counts from 0 (CSS counter, only when the pill was not painted yet) and, at 80 % or more, one
 * light sweep crosses it. Never again in that session; nothing with reduced motion.
 */

/** Splits "92 %" into 92 and " %" for the counter; null when the text does not start with the number. */
export function fitCountParts(text: string, value: number): { to: number; suffix: string } | null {
  const m = /^(\d+)(.*)$/.exec(text);
  return m && Number(m[1]) === value ? { to: value, suffix: m[2] } : null;
}
export function FitScore({ score, text, label, tip, inline, motionKey, className, size }: { score: number; text: string; label: string; tip?: string; inline?: boolean; motionKey?: string; className?: string; size?: RingSize }) {
  const value = fitScoreValue(score);
  const band: FitBand = fitBand(value);
  const ref = React.useRef<HTMLSpanElement>(null);
  const entrance = useOncePerSession(ref, motionKey);
  // Pedro 2026-12-14: a ring filled to the %, the number in the middle (rows: the number only; panel: "92 %").
  const ring: RingSize = size ?? (inline ? "md" : "sm");
  const shown = ring === "sm" ? String(value) : text;
  const count = entrance === "full" ? fitCountParts(shown, value) : null;
  const pill = (
    <RingShape
      ref={ref}
      fill={value}
      size={ring}
      className={cn("v2-fit num", `v2-fit--${band}`, className)}
      data-slot="v2-fit-score"
      data-band={band}
      data-enter={entrance ?? undefined}
      data-count={count ? "" : undefined}
      data-glow={entrance && value >= 80 ? "" : undefined}
      data-suffix={count?.suffix}
      style={count ? ({ "--v2-fit-to": count.to } as React.CSSProperties) : undefined}
      {...(inline ? {} : { "data-row-control": "" })}
    >
      <span className="v2-fit-text v2-mring-num" aria-hidden>{shown}</span>
      <span className="sr-only">{label}</span>
    </RingShape>
  );
  if (inline || !tip) return pill;
  return (
    <TooltipPrimitive.Provider delayDuration={200}>
      <TooltipPrimitive.Root>
        <TooltipPrimitive.Trigger asChild>{pill}</TooltipPrimitive.Trigger>
        <TooltipPrimitive.Portal>
          <TooltipPrimitive.Content className="v2-tooltip" sideOffset={6} aria-hidden>
            {tip}
          </TooltipPrimitive.Content>
        </TooltipPrimitive.Portal>
      </TooltipPrimitive.Root>
    </TooltipPrimitive.Provider>
  );
}

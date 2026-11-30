"use client";

import * as React from "react";
import { Tooltip as TooltipPrimitive } from "radix-ui";
import { cn } from "@/lib/utils";
import { fitBand, type FitBand } from "@/lib/app/fit-band";

/** The shown value: rounded and kept within 0–100. */
export const fitScoreValue = (score: number) => (Number.isFinite(score) ? Math.max(0, Math.min(100, Math.round(score))) : 0);

/**
 * FitScore (APP-551): the compatibility % of a role, in place of the eligibility tick on a fit's row and next to "Porque
 * te serve" in the panel. A 28 px pill with the number ("92 %", `text`) coloured by band: very high ≥ 85 (success), high
 * 70–84 (brand), medium (neutral). The number is always written, so the band never depends on colour alone. Screen
 * readers read `label` ("Compatibilidade 92 %"); pointer users get `tip` ("Compatibilidade muito alta · 92 %") in a
 * tooltip. `inline`: no tooltip and no row-control marker (inside a heading).
 */
export function FitScore({ score, text, label, tip, inline, className }: { score: number; text: string; label: string; tip?: string; inline?: boolean; className?: string }) {
  const band: FitBand = fitBand(fitScoreValue(score));
  const pill = (
    <span className={cn("v2-fit num", `v2-fit--${band}`, className)} data-slot="v2-fit-score" data-band={band} {...(inline ? {} : { "data-row-control": "" })}>
      <span aria-hidden>{text}</span>
      <span className="sr-only">{label}</span>
    </span>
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

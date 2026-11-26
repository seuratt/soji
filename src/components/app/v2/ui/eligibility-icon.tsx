"use client";

import * as React from "react";
import { Check, CircleHelp, Lock, X } from "lucide-react";
import { Tooltip as TooltipPrimitive } from "radix-ui";
import { cn } from "@/lib/utils";

export type EligibilityStatus = "ok" | "warn" | "no" | "locked";

const ICON = { ok: Check, warn: CircleHelp, no: X, locked: Lock } as const;

/**
 * Eligibility as an icon (§6 Vagas): 28 px circle. The text is in a tooltip for pointer users and in `sr-only` for
 * screen readers, so the status never depends on colour or hover alone.
 */
export function EligibilityIcon({ status, label, className }: { status: EligibilityStatus; label: string; className?: string }) {
  const Icon = ICON[status];
  return (
    <TooltipPrimitive.Provider delayDuration={200}>
      <TooltipPrimitive.Root>
        <TooltipPrimitive.Trigger asChild>
          <span className={cn("v2-elig", `v2-elig--${status}`, className)} data-slot="v2-eligibility" data-status={status} data-row-control="">
            <Icon aria-hidden />
            <span className="sr-only">{label}</span>
          </span>
        </TooltipPrimitive.Trigger>
        <TooltipPrimitive.Portal>
          <TooltipPrimitive.Content className="v2-tooltip" sideOffset={6} aria-hidden>
            {label}
          </TooltipPrimitive.Content>
        </TooltipPrimitive.Portal>
      </TooltipPrimitive.Root>
    </TooltipPrimitive.Provider>
  );
}

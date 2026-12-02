import * as React from "react";
import { cn } from "@/lib/utils";

/**
 * ProgressRing (APP-529, prototype Perfil): a small conic ring with the percentage inside, for one "how complete is it"
 * number next to its own text (Perfil › "Perfil 88 % completo"). 44 px by default, 64 px with `size="lg"`.
 *
 * Decorative by default (`aria-hidden`), because the row or heading beside it already says the number. Pass `label`
 * only when the ring stands alone: it then becomes `role="img"` with that name.
 * APP-554: `text` replaces the percentage inside (the weekly goal shows "3/5").
 */
export function ProgressRing({ value, size = "md", label, text, className }: { value: number; size?: "md" | "lg"; label?: string; text?: string; className?: string }) {
  const pct = progressRingValue(value);
  return (
    <span
      className={cn("v2-ring", size === "lg" && "v2-ring--lg", className)}
      style={{ "--v2-ring-p": pct } as React.CSSProperties}
      data-slot="v2-progress-ring"
      {...(label ? { role: "img", "aria-label": label } : { "aria-hidden": true })}
    >
      <span className="v2-ring-value num">{text ?? `${pct}%`}</span>
    </span>
  );
}

/** 0–100, whole number (NaN → 0). */
export function progressRingValue(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.max(0, Math.min(100, Math.round(value)));
}

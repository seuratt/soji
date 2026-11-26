import * as React from "react";
import { cn } from "@/lib/utils";

export type ChipTone = "neutral" | "ok" | "warn" | "no" | "brand";

/** Chip (§4.2): 24 px (20 in rows with `size="sm"`), pill radius. Colour is for status only and always comes with text. */
export function Chip({
  tone = "neutral",
  size = "md",
  icon,
  className,
  children,
  ...rest
}: React.HTMLAttributes<HTMLSpanElement> & { tone?: ChipTone; size?: "sm" | "md"; icon?: React.ReactNode }) {
  return (
    <span className={cn("v2-chip", tone !== "neutral" && `v2-chip--${tone}`, size === "sm" && "v2-chip--sm", className)} data-slot="v2-chip" {...rest}>
      {icon != null && <span aria-hidden className="contents">{icon}</span>}
      {children}
    </span>
  );
}

import * as React from "react";
import { cn } from "@/lib/utils";
import { Mascot, type MascotPose, MASCOT_SIZES } from "./mascot";

/**
 * MascotSay (Avi fase 1, 2026-12-15): Avi speaking. The mascot and a speech bubble with its line, Duolingo-style.
 * - `layout="side"` (default): mascot left, bubble right, tail pointing at the mascot — the question screens.
 * - `layout="stack"`: bubble above a big centred mascot, tail down — hello, promise and celebration screens.
 * The bubble is the text (a live region only with `live`, for reactions that appear after an answer); the picture stays
 * decorative. `id` lets a ChoiceList name its group with the line (`labelledBy`).
 */
export function MascotSay({
  pose,
  children,
  layout = "side",
  size,
  id,
  live = false,
  className,
}: {
  pose: MascotPose;
  children: React.ReactNode;
  layout?: "side" | "stack";
  size?: keyof typeof MASCOT_SIZES;
  id?: string;
  live?: boolean;
  className?: string;
}) {
  return (
    <div className={cn("v2-say", `v2-say--${layout}`, className)} data-slot="v2-mascot-say">
      {layout === "stack" ? (
        <>
          <p className="v2-say-bubble" id={id} aria-live={live ? "polite" : undefined}>
            {children}
          </p>
          <Mascot pose={pose} size={size ?? "xl"} className="v2-say-mascot" />
        </>
      ) : (
        <>
          <Mascot pose={pose} size={size ?? "md"} className="v2-say-mascot" />
          <p className="v2-say-bubble" id={id} aria-live={live ? "polite" : undefined}>
            {children}
          </p>
        </>
      )}
    </div>
  );
}

import * as React from "react";
import { Plane } from "lucide-react";
import { Chip, type ChipTone } from "./chip";

export type VisaTagState = "free" | "sponsors" | "no" | "unknown";

const TONE: Record<VisaTagState, ChipTone> = { free: "ok", sponsors: "brand", no: "warn", unknown: "neutral" };

/**
 * Visa tag (APP-553): the visa state of a job for the person, as a small `Chip` with a plane icon. Four states, each with
 * its own words (colour never alone): free (ok), sponsors (brand), does not sponsor (warn), not stated (neutral). The
 * visible text is short ("Visto · patrocina"); the screen reader reads `label`, the full state ("Visto: Precisas de visto ·
 * patrocina"). No tag at all when the state is unknown to us (no nationality in the profile, or no place in the posting).
 */
export function VisaTag({ state, text, short, label, size = "sm", quiet, className }: { state: VisaTagState; text: string; /** Shorter words below 560 px of App width ("Patrocina"), so the row's place stays readable (L2). */ short?: string; label: string; size?: "sm" | "md"; /** Neutral colour (in a list row, where another chip may already carry colour). */ quiet?: boolean; className?: string }) {
  return (
    <Chip tone={quiet ? "neutral" : TONE[state]} size={size} icon={<Plane />} className={className} data-visa={state}>
      {short ? (
        <>
          <span aria-hidden="true" className="v2-hide-narrow">{text}</span>
          <span aria-hidden="true" className="v2-only-narrow">{short}</span>
        </>
      ) : (
        <span aria-hidden="true">{text}</span>
      )}
      <span className="sr-only">{label}</span>
    </Chip>
  );
}

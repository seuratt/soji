"use client";

import { Sparkles } from "lucide-react";
import { MATCH_CARD_ID, openMatchCard, sendMatchEvent } from "@/lib/job-match/client-store";

/**
 * With the match card on (switch job_match_card), the sidebar points to the card instead of offering the separate CV check,
 * so the page makes one offer about the visitor's CV, not two.
 */
export function MatchCardLink({ label, locale, jobRef }: { label: string; locale: string; jobRef: string }) {
  return (
    <div className="mt-6 text-center">
      <a
        href={`#${MATCH_CARD_ID}`}
        onClick={(e) => {
          if (openMatchCard()) e.preventDefault();
          sendMatchEvent("match_card_click", locale, { job: jobRef.slice(0, 80), via: "sidebar" });
        }}
        className="flex min-h-12 w-full items-center justify-center gap-2 rounded-full border-2 border-accent/60 bg-accent-soft px-5 py-3 text-center text-base font-semibold text-accent-strong transition-colors hover:border-accent hover:bg-accent/20"
      >
        <Sparkles className="size-5 shrink-0" aria-hidden />
        {label}
      </a>
    </div>
  );
}

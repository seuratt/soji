"use client";

import { MATCH_CARD_ID, openMatchCard, sendMatchEvent } from "@/lib/job-match/client-store";

/**
 * With the match card on (switch job_match_card), the sidebar points to the card instead of offering the separate CV check,
 * so the page makes one offer about the visitor's CV, not two.
 */
export function MatchCardLink({ label, locale, jobRef }: { label: string; locale: string; jobRef: string }) {
  return (
    <div className="mt-4 text-center">
      <a
        href={`#${MATCH_CARD_ID}`}
        onClick={(e) => {
          if (openMatchCard()) e.preventDefault();
          sendMatchEvent("match_card_click", locale, { job: jobRef.slice(0, 80), via: "sidebar" });
        }}
        // Quiet outline, one line: Apply stays the only solid button in the sidebar.
        className="flex min-h-11 w-full items-center justify-center rounded-full border border-accent/50 px-4 text-center text-sm font-medium whitespace-nowrap text-accent-strong transition-colors hover:bg-accent-soft"
      >
        {label}
      </a>
    </div>
  );
}

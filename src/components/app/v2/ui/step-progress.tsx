"use client";

import * as React from "react";
import { cn } from "@/lib/utils";
import { StatusDot } from "./count-filters";

export type StepProgressState = "done" | "active" | "todo";
export type StepProgressItem = { key: string; label: React.ReactNode; state: StepProgressState };

/** Keys that moved to "done" since the previous render (they draw their check once). */
export function newlyDone(prev: Record<string, StepProgressState>, items: StepProgressItem[]): string[] {
  return items.filter((i) => i.state === "done" && prev[i.key] !== undefined && prev[i.key] !== "done").map((i) => i.key);
}

/**
 * StepProgress (motion spec M10): the honest steps of a wait (the AI preparation queue). Each step follows a real state
 * from the server — never a timer. Active: spinner; done: a check that draws itself when the step finishes in front of
 * the person (a step already done on first paint shows it whole); todo: muted. `words` are the states read to screen
 * readers, and the polite status line says the current step. Reduced motion: the check appears whole.
 */
export function StepProgress({
  items,
  words,
  readyText,
  className,
}: {
  items: StepProgressItem[];
  words: Record<StepProgressState, string>;
  /** Announced when every step is done. */
  readyText: string;
  className?: string;
}) {
  const [prev, setPrev] = React.useState<Record<string, StepProgressState>>(() => Object.fromEntries(items.map((i) => [i.key, i.state])));
  const [drawing, setDrawing] = React.useState<string[]>([]);
  const signature = items.map((i) => `${i.key}:${i.state}`).join("|");
  const [seen, setSeen] = React.useState(signature);
  if (seen !== signature) {
    // Derived during render (React's "adjusting state when a prop changes" pattern): no effect, no extra paint.
    setSeen(signature);
    setDrawing((d) => [...new Set([...d, ...newlyDone(prev, items)])]);
    setPrev(Object.fromEntries(items.map((i) => [i.key, i.state])));
  }
  const now = items.find((i) => i.state === "active");

  return (
    <>
      <ol className={cn("v2-steps", className)} data-slot="v2-step-progress">
        {items.map((i) => (
          <li key={i.key} className="v2-step" data-state={i.state} aria-current={i.state === "active" ? "step" : undefined}>
            <span className="v2-step-mark" aria-hidden>
              {i.state === "active" ? (
                <span className="v2-btn-spinner v2-step-spin" />
              ) : i.state === "done" ? (
                <svg viewBox="0 0 24 24" className="v2-step-check" data-draw={drawing.includes(i.key) ? "" : undefined}>
                  <path d="M5 12.5l4.5 4.5L19 7.5" />
                </svg>
              ) : (
                <StatusDot tone="closed" size="md" />
              )}
            </span>
            <span className="v2-step-label">
              {i.label}
              <span className="sr-only"> · {words[i.state]}</span>
            </span>
          </li>
        ))}
      </ol>
      <p className="sr-only" role="status">
        {now ? (
          <>
            {now.label} · {words.active}
          </>
        ) : (
          readyText
        )}
      </p>
    </>
  );
}

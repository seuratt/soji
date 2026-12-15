"use client";

import * as React from "react";
import { cn } from "@/lib/utils";
import { MascotSay } from "./mascot-say";
import type { MascotPose } from "./mascot";

/**
 * Avi fase 3 · the lesson bar on top of a multi-step flow (the apply dialog): "Passo 2 de 5 · Preparar", one segment per
 * step (done / now / to come, by fill AND by the words), and an optional short line from Avi for the step. Decorative bar,
 * real `progressbar` semantics with the step in words.
 */
export function lessonShare(index: number, total: number): number {
  if (total <= 0) return 0;
  return Math.max(0, Math.min(1, index / total));
}

export function LessonBar({
  label,
  stepText,
  index,
  total,
  say,
  pose = "lembrar",
  className,
}: {
  /** Name of the bar for screen readers ("Progresso da candidatura"). */
  label: string;
  /** The current step in words ("Passo 2 de 5 · Preparar"); also the bar's value text. */
  stepText: string;
  /** 1-based current step. */
  index: number;
  total: number;
  /** Avi's line for this step (optional). */
  say?: React.ReactNode;
  pose?: MascotPose;
  className?: string;
}) {
  return (
    <div className={cn("v2-lesson", className)} data-slot="v2-lesson-bar">
      <div
        className="v2-lesson-track"
        role="progressbar"
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={total}
        aria-valuenow={index}
        aria-valuetext={stepText}
        style={{ "--v2-lesson-share": lessonShare(index, total) } as React.CSSProperties}
      >
        {Array.from({ length: total }, (_, i) => (
          <span key={i} className="v2-lesson-seg" data-state={i + 1 < index ? "done" : i + 1 === index ? "now" : "todo"} />
        ))}
      </div>
      <p className="v2-lesson-step" aria-hidden="true">
        {stepText}
      </p>
      {say ? (
        <MascotSay pose={pose} size="sm" className="v2-lesson-say">
          {say}
        </MascotSay>
      ) : null}
    </div>
  );
}

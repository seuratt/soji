import * as React from "react";
import { Flame, Snowflake, Moon } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * StreakFlame (APP-554): the daily streak as a flame + the number of days. Filled warm flame when today's task is done,
 * outlined while it is still to do, a moon while paused. Never only colour: the state is also in the icon shape and in
 * the text (`label`, read by screen readers). `freezes` adds the snowflake with how many freezes are held.
 */
export type StreakState = "done" | "pending" | "paused";

export function streakState(todayDone: boolean, paused: boolean): StreakState {
  return paused ? "paused" : todayDone ? "done" : "pending";
}

export function StreakFlame({
  days,
  state,
  label,
  freezes,
  freezesLabel,
  size = "md",
  className,
}: {
  days: number;
  state: StreakState;
  /** Full text, e.g. "5 dias seguidos, tarefa de hoje feita". */
  label: string;
  freezes?: number;
  freezesLabel?: string;
  size?: "md" | "lg";
  className?: string;
}) {
  const Icon = state === "paused" ? Moon : Flame;
  return (
    <span className={cn("v2-flame", `v2-flame--${state}`, size === "lg" && "v2-flame--lg", className)} data-slot="v2-streak-flame">
      <span className="v2-flame-main">
        <Icon aria-hidden="true" className="v2-flame-icon" />
        <span className="v2-flame-n num" aria-hidden="true">{days}</span>
        <span className="sr-only">{label}</span>
      </span>
      {freezes != null && freezes > 0 && (
        <span className="v2-flame-freeze">
          <Snowflake aria-hidden="true" />
          <span className="num" aria-hidden="true">{freezes}</span>
          {freezesLabel && <span className="sr-only">{freezesLabel}</span>}
        </span>
      )}
    </span>
  );
}

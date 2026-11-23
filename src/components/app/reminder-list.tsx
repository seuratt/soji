"use client";

import { Check } from "lucide-react";
import { cn } from "@/lib/utils";
import { Pill } from "./states";

export type Reminder = { id: string; title: string; sub?: string; priority: "high" | "medium" | "low"; due: string; done: boolean };

const TONE = { high: "danger", medium: "warning", low: "success" } as const;

/** Task list with priority and due text (CRM "Tasks" reference). Done = struck through. `onToggle` makes the box clickable. */
export function ReminderList({
  items,
  priorityLabel,
  onToggle,
}: {
  items: Reminder[];
  priorityLabel: Record<Reminder["priority"], string>;
  onToggle?: (id: string, done: boolean) => void;
}) {
  return (
    <ul className="flex flex-col gap-2.5">
      {items.map((r) => (
        <li key={r.id} className="flex gap-3 rounded-[10px] border p-3">
          <button
            type="button"
            role="checkbox"
            aria-checked={r.done}
            aria-label={r.title}
            disabled={!onToggle}
            onClick={() => onToggle?.(r.id, !r.done)}
            className={cn(
              "mt-0.5 grid size-4 shrink-0 place-items-center rounded border-[1.5px] border-chart-4 disabled:cursor-default",
              r.done && "border-primary bg-primary text-primary-foreground",
            )}
          >
            {r.done && <Check className="size-3" strokeWidth={3} />}
          </button>
          <div className="min-w-0 flex-1">
            <p className={cn("font-medium", r.done && "text-muted-foreground line-through")}>{r.title}</p>
            {r.sub && <p className={cn("text-xs text-muted-foreground", r.done && "line-through")}>{r.sub}</p>}
            {!r.done && (
              <div className="mt-2 flex items-center gap-1.5">
                <Pill tone={TONE[r.priority]}>{priorityLabel[r.priority]}</Pill>
                <span className="text-xs text-muted-foreground">{r.due}</span>
              </div>
            )}
          </div>
        </li>
      ))}
    </ul>
  );
}

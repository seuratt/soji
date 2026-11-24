"use client";

import { useState } from "react";
import { Check } from "lucide-react";
import { cn } from "@/lib/utils";

export type TimelineItem = { id: string; title: string; meta?: string; at?: string; state: "done" | "current" | "todo" };

/**
 * Vertical history (order-timeline reference, image 1): "in progress" first, finished steps struck through below,
 * older finished steps folded behind "N items hidden". Used for the state history of an application (DS10).
 */
function Row({ it }: { it: TimelineItem }) {
  return (
    <li className="relative flex gap-3 pb-4 last:pb-0">
      <span
        className={cn(
          "relative z-10 mt-0.5 grid size-5 shrink-0 place-items-center rounded-full border bg-card",
          it.state === "done" && "border-success/40 bg-success-soft text-success",
          it.state === "current" && "border-brand bg-brand text-white",
        )}
        aria-hidden
      >
        {it.state === "done" ? <Check className="size-3" /> : it.state === "current" ? <span className="size-1.5 rounded-full bg-white" /> : null}
      </span>
      <div className="min-w-0 flex-1">
        <div className="flex items-baseline gap-2">
          <p className={cn("min-w-0 flex-1 font-medium", it.state === "done" && "text-muted-foreground line-through decoration-muted-foreground/60")}>{it.title}</p>
          {it.at && <span className="shrink-0 text-xs text-muted-foreground tabular-nums">{it.at}</span>}
        </div>
        {it.meta && <p className="text-xs text-muted-foreground">{it.meta}</p>}
      </div>
    </li>
  );
}

function Group({ label, list }: { label: string; list: TimelineItem[] }) {
  return (
    list.length ? (
      <div>
        <p className="mb-2 pl-8 text-xs font-medium tracking-wide text-muted-foreground uppercase">{label}</p>
        <ol className="relative before:absolute before:top-1 before:bottom-1 before:left-[9.5px] before:w-px before:bg-border">
          {list.map((it) => (
            <Row key={it.id} it={it} />
          ))}
        </ol>
      </div>
    ) : null
  );
}

export function Timeline({
  items,
  labels,
  visibleDone = 3,
}: {
  items: TimelineItem[];
  /** `hidden` uses {n} for the count (plain strings so a server page can pass them). */
  labels: { inProgress: string; done: string; hidden: string };
  visibleDone?: number;
}) {
  const [open, setOpen] = useState(false);
  const active = items.filter((i) => i.state !== "done");
  const done = items.filter((i) => i.state === "done");
  const shownDone = open ? done : done.slice(0, visibleDone);
  const hidden = done.length - shownDone.length;

  return (
    <div className="flex flex-col gap-5">
      <Group label={labels.inProgress} list={active} />
      <Group label={labels.done} list={shownDone} />
      {hidden > 0 && (
        <button type="button" onClick={() => setOpen(true)} className="self-start pl-8 text-sm font-medium text-brand hover:underline">
          {labels.hidden.replace("{n}", String(hidden))}
        </button>
      )}
    </div>
  );
}

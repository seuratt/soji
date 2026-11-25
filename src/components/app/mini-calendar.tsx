"use client";

import { useMemo, useRef, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils";
import { addDays, monthGrid } from "@/lib/app/calendar";
import { Pill, type PillTone } from "./states";

export type CalEvent = { id: string; date: string; title: string; sub?: string; kind: string; kindLabel: string; tone?: PillTone };

/**
 * Month grid with dots on days that have events, a filter, and the list of the selected day (June calendar reference, DS11).
 * Keyboard: arrows move by day/week, Home/End to week edges; the grid is a single tab stop.
 */
export function MiniCalendar({
  events,
  today,
  locale,
  filters,
  labels,
}: {
  events: CalEvent[];
  today: string;
  locale: string;
  /** [{key:"all",label}, {key:"INTERVIEW",label}, …]; key "all" shows everything. */
  filters: { key: string; label: string }[];
  labels: { prev: string; next: string; empty: string };
}) {
  const [selected, setSelected] = useState(today);
  const [view, setView] = useState(() => ({ y: Number(today.slice(0, 4)), m: Number(today.slice(5, 7)) - 1 }));
  const [filter, setFilter] = useState(filters[0]?.key ?? "all");
  const gridRef = useRef<HTMLDivElement>(null);

  const shown = filter === "all" ? events : events.filter((e) => e.kind === filter);
  const byDay = useMemo(() => {
    const m = new Map<string, CalEvent[]>();
    for (const e of shown) m.set(e.date, [...(m.get(e.date) ?? []), e]);
    return m;
  }, [shown]);
  const grid = monthGrid(view.y, view.m);
  const weekdays = grid.slice(0, 7).map((d) => new Intl.DateTimeFormat(locale, { weekday: "narrow", timeZone: "UTC" }).format(new Date(`${d.iso}T00:00:00Z`)));
  const title = new Intl.DateTimeFormat(locale, { month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(Date.UTC(view.y, view.m, 1)));

  const move = (m: number) => setView((v) => ({ y: v.y + Math.floor((v.m + m) / 12), m: (((v.m + m) % 12) + 12) % 12 }));
  const select = (iso: string) => {
    setSelected(iso);
    const y = Number(iso.slice(0, 4));
    const m = Number(iso.slice(5, 7)) - 1;
    if (y !== view.y || m !== view.m) setView({ y, m });
  };
  const onKey = (e: React.KeyboardEvent) => {
    const step = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 }[e.key];
    if (step) {
      e.preventDefault();
      select(addDays(selected, step));
    }
  };

  return (
    <div>
      <div className="mb-2 flex items-center">
        <p className="min-w-0 flex-1 truncate font-semibold whitespace-nowrap first-letter:uppercase">{title}</p>
        <button type="button" onClick={() => move(-1)} className="grid size-8 place-items-center rounded-md hover:bg-muted" aria-label={labels.prev}>
          <ChevronLeft className="size-4" />
        </button>
        <button type="button" onClick={() => move(1)} className="grid size-8 place-items-center rounded-md hover:bg-muted" aria-label={labels.next}>
          <ChevronRight className="size-4" />
        </button>
      </div>
      <div ref={gridRef} role="grid" aria-label={title} tabIndex={0} onKeyDown={onKey} className="grid grid-cols-7 gap-0.5 rounded-lg text-center outline-offset-2">
        {/* Rows use display:contents so the CSS grid stays one 7-column grid while the ARIA grid gets its rows (WCAG 1.3.1). */}
        <div role="row" className="contents">
          {weekdays.map((w, i) => (
            <span key={i} role="columnheader" className="py-1 text-xs text-muted-foreground uppercase">
              {w}
            </span>
          ))}
        </div>
        {Array.from({ length: grid.length / 7 }, (_, week) => <div key={week} role="row" className="contents">{grid.slice(week * 7, week * 7 + 7).map((d) => {
          const has = byDay.has(d.iso);
          const sel = d.iso === selected;
          return (
            <button
              key={d.iso}
              type="button"
              role="gridcell"
              tabIndex={-1}
              aria-selected={sel}
              aria-label={`${d.iso}${has ? ` · ${byDay.get(d.iso)!.length}` : ""}`}
              onClick={() => select(d.iso)}
              className={cn(
                "relative rounded-lg pt-1.5 pb-2.5 text-[13px] tabular-nums hover:bg-muted",
                // Days of the next/previous month stay readable (4.5:1); being outside the month is said by the date label.
                !d.inMonth && "text-muted-foreground",
                d.iso === today && !sel && "font-semibold text-brand",
                sel && "bg-primary text-primary-foreground hover:bg-primary",
              )}
            >
              {d.day}
              {has && <span className="absolute bottom-1 left-1/2 size-1 -translate-x-1/2 rounded-full bg-current" aria-hidden />}
            </button>
          );
        })}</div>)}
      </div>
      {filters.length > 1 && (
        <div className="mt-3 inline-flex max-w-full flex-wrap gap-0.5 rounded-lg bg-muted p-[3px]" role="tablist">
          {filters.map((f) => (
            <button
              key={f.key}
              type="button"
              role="tab"
              aria-selected={filter === f.key}
              onClick={() => setFilter(f.key)}
              className={cn("rounded-md px-2.5 py-1 text-xs text-muted-foreground", filter === f.key && "bg-card text-foreground shadow-xs")}
            >
              {f.label}
            </button>
          ))}
        </div>
      )}
      <ul className="mt-2 divide-y">
        {(byDay.get(selected) ?? []).map((e) => (
          <li key={e.id} className="flex items-center gap-3 py-2.5">
            <div className="min-w-0 flex-1">
              <p className="truncate font-medium">{e.title}</p>
              {e.sub && <p className="truncate text-xs text-muted-foreground">{e.sub}</p>}
            </div>
            <Pill tone={e.tone ?? "info"}>{e.kindLabel}</Pill>
          </li>
        ))}
        {!byDay.get(selected)?.length && <li className="py-3 text-sm text-muted-foreground">{labels.empty}</li>}
      </ul>
    </div>
  );
}

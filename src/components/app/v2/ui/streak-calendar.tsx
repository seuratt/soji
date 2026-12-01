import * as React from "react";
import { Check, Moon, Snowflake } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * StreakCalendar (APP-554): the last weeks of the daily streak, Monday first. Each state has its own shape, not only a
 * colour: done = filled with a check, frozen = snowflake, paused = moon, no activity = empty ring, today = outlined.
 * `month` shows the month name(s) above the grid ("novembro – dezembro", G4). A real table (weekday headers) and each cell's full text for screen readers ("1 dez: Feito").
 */
export type CalendarCellState = "active" | "frozen" | "paused" | "missed" | "future" | "today";
export type CalendarCell = { day: string; num: string; state: CalendarCellState; label: string };

export function StreakCalendar({ weeks, weekdays, caption, month, legend, className }: { weeks: CalendarCell[][]; weekdays: string[]; caption: string; month?: string; legend: { state: CalendarCellState; label: string }[]; className?: string }) {
  return (
    <div className={cn("v2-scal", className)} data-slot="v2-streak-calendar">
      {month && <p className="v2-label v2-scal-month" aria-hidden="true">{month}</p>}
      <table className="v2-scal-table">
        <caption className="sr-only">{caption}</caption>
        <thead>
          <tr>
            {weekdays.map((d, i) => (
              <th key={i} scope="col" className="v2-caption">{d}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {weeks.map((w, i) => (
            <tr key={i}>
              {w.map((c) => (
                <td key={c.day}>
                  <span className={cn("v2-scal-day", `v2-scal-day--${c.state}`)}>
                    <CellMark state={c.state} num={c.num} />
                    <span className="sr-only">{c.label}</span>
                  </span>
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      <ul className="v2-scal-legend" aria-hidden="true">
        {legend.map((l) => (
          <li key={l.state} className="v2-meta">
            <span className={cn("v2-scal-day v2-scal-day--sm", `v2-scal-day--${l.state}`)}>
              <CellMark state={l.state} num="" />
            </span>
            {l.label}
          </li>
        ))}
      </ul>
    </div>
  );
}

function CellMark({ state, num }: { state: CalendarCellState; num: string }) {
  if (state === "active") return <Check aria-hidden="true" />;
  if (state === "frozen") return <Snowflake aria-hidden="true" />;
  if (state === "paused") return <Moon aria-hidden="true" />;
  return <span className="num" aria-hidden="true">{num}</span>;
}

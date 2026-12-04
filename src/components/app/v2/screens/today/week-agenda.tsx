import * as React from "react";
import Link from "next/link";
import { Section } from "@/components/app/v2/ui/section";
import { Button } from "@/components/app/v2/ui/button";
import { StatusDot, type StatusDotTone } from "@/components/app/v2/ui/count-filters";
import type { WeekKind } from "@/lib/app/today-week";
import type { TodayData } from "./today-screen";

/** Dot per event kind (APP-522): interviews and tests in their stage colours (as in Candidaturas), "Vagas para ti" brand,
 *  expected payments success, reminders and work ends fg-3. Always beside the text. */
const DOT: Record<WeekKind, StatusDotTone> = { interview: "entrevista", test: "teste", picks: "brand", payment: "success", reminder: "closed", workEnd: "closed" };

/**
 * Esta semana (APP-522, decision R2.4): a list, not a calendar. One row per day (today always; then the days with
 * something, up to 5): a 44 px column with the weekday (caption, upper case) and the day number (today in brand text),
 * then the events, each a dot and a line of text (a link when it has a place to go). The full month lives in Calendar (its own destination).
 */
export function WeekAgenda({ week }: { week: NonNullable<TodayData["week"]> }) {
  return (
    <Section
      title={week.title}
      action={
        <Button asChild variant="link" size="sm">
          <Link href={week.agendaHref}>{week.agenda}</Link>
        </Button>
      }
    >
      <ol className="v2-week" aria-label={week.label}>
        {week.days.map((d) => (
          <li key={d.date} className="v2-week-day" data-today={d.isToday ? "" : undefined}>
            <time className="v2-week-date" dateTime={d.date}>
              <span className="v2-week-wd" aria-hidden="true">{d.weekday}</span>
              <span className="v2-week-num num" aria-hidden="true">{d.day}</span>
              <span className="sr-only">{d.full}</span>
            </time>
            {d.events.length ? (
              <ul className="v2-week-events">
                {d.events.map((e) => (
                  <li key={e.id}>
                    {e.href ? (
                      <Link href={e.href} className="v2-week-ev v2-week-ev--link">
                        <StatusDot tone={DOT[e.kind]} />
                        <span className="v2-week-ev-text">{e.text}</span>
                      </Link>
                    ) : (
                      <span className="v2-week-ev">
                        <StatusDot tone={DOT[e.kind]} />
                        <span className="v2-week-ev-text">{e.text}</span>
                      </span>
                    )}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="v2-week-ev v2-week-empty">{week.todayEmpty}</p>
            )}
          </li>
        ))}
        {week.more && (
          <li className="v2-week-more">
            <Link href={week.agendaHref} className="v2-week-ev v2-week-ev--link">
              {week.more} · {week.agenda}
            </Link>
          </li>
        )}
      </ol>
    </Section>
  );
}

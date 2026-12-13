"use client";

import * as React from "react";
import Link from "next/link";
import { Section } from "@/components/app/v2/ui/section";
import { Button } from "@/components/app/v2/ui/button";
import { List } from "@/components/app/v2/ui/list";
import { Row } from "@/components/app/v2/ui/row";
import { StatusDot, type StatusDotTone } from "@/components/app/v2/ui/count-filters";
import type { WeekKind } from "@/lib/app/today-week";
import type { TodayData } from "./today-screen";

/** Dot per kind (as in the old Esta semana, APP-522): stage colours for interviews and tests, success for payments. */
const DOT: Record<WeekKind, StatusDotTone> = { interview: "entrevista", test: "teste", picks: "brand", payment: "success", reminder: "closed", workEnd: "closed" };

/**
 * Hoje › A seguir (distill 2026-12-13): the next dated, real things (interviews, tests, reminders, payments, work ends),
 * at most 4, one row each with the day. Rendered only when there is something; never an empty agenda.
 */
export function UpNext({ data }: { data: NonNullable<TodayData["upNext"]> }) {
  return (
    <Section
      title={data.title}
      action={
        <Button asChild variant="link" size="sm">
          <Link href={data.agendaHref}>{data.agenda}</Link>
        </Button>
      }
    >
      <List>
        {data.items.map((e) => (
          <Row
            key={e.id}
            leading={<StatusDot tone={DOT[e.kind]} size="md" />}
            title={e.text}
            meta={
              <time dateTime={e.date} title={e.whenFull}>
                {e.when}
              </time>
            }
            {...(e.href ? { href: e.href, chevron: true } : {})}
          />
        ))}
      </List>
    </Section>
  );
}

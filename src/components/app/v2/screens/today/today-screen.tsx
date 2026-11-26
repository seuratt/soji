"use client";

import * as React from "react";
import { AlarmClock, CalendarClock, Clock, ListChecks, Send, Sparkles, UserRoundCheck } from "lucide-react";
import { PageHeader } from "@/components/app/v2/ui/page-header";
import { StatStrip, type StatItem } from "@/components/app/v2/ui/stat-strip";
import { Section } from "@/components/app/v2/ui/section";
import { List } from "@/components/app/v2/ui/list";
import { Row, RowIcon } from "@/components/app/v2/ui/row";
import { Button } from "@/components/app/v2/ui/button";
import { useCapture } from "@/components/app/v2/capture/capture-provider";
import { fmtMoney } from "@/lib/app/format";
import { TODAY_TASKS_MAX, type Segment, type TodayTask, type TodayTaskKind } from "@/lib/app/today-tasks";

/** Everything the screen shows, computed on the server (text in the account's locale and time zone: no hydration drift). */
export type TodayData = {
  locale: string;
  greeting: string;
  state: Segment[];
  stats: {
    label: string;
    active: { label: string; value: number; sub?: string; href: string };
    interviews: { label: string; value: number; sub?: string; href: string };
    /** `cents` null = nothing logged this month and no goal: the value shows "–". */
    earnings: { label: string; cents: number | null; currency: string; sub?: string; progress?: number; progressLabel?: string; href: string };
  };
  todo: { title: string; meta: string; seeAll: string; seeLess: string; empty: string };
  /** Every task, already sorted by urgency (`pickTasks`). The screen shows the first 5. */
  tasks: TodayTask[];
};

const ICON: Record<TodayTaskKind, { icon: React.ReactNode; tone: "neutral" | "brand" | "warn" | "ok" }> = {
  event: { icon: <CalendarClock />, tone: "brand" },
  reminder: { icon: <AlarmClock />, tone: "neutral" },
  followup: { icon: <Send />, tone: "warn" },
  prep: { icon: <Sparkles />, tone: "brand" },
  hours: { icon: <Clock />, tone: "neutral" },
  picks: { icon: <ListChecks />, tone: "brand" },
  setup: { icon: <ListChecks />, tone: "neutral" },
  profile: { icon: <UserRoundCheck />, tone: "neutral" },
};

function StateLine({ segments }: { segments: Segment[] }) {
  return (
    <>
      {segments.map((s, i) => (s.strong ? <b key={i}>{s.text}</b> : <React.Fragment key={i}>{s.text}</React.Fragment>))}
    </>
  );
}

/**
 * Hoje v2, top part (APP-521, PLANO_REDESIGN_UX_UI.md §6 Hoje): the greeting is the strongest element, then the three
 * numbers in one StatStrip (no frame per number) and "Para fazer" (up to 5 tasks, most urgent first; each row does its
 * action in one tap). `forYou` and `aside` are filled by APP-522 (Vagas para ti; Esta semana and Academy). The grid
 * (1.7fr / 1fr from 900 px) is always there; on phones one column in reading order.
 */
export function TodayScreen({ data, forYou, aside }: { data: TodayData; forYou?: React.ReactNode; aside?: React.ReactNode }) {
  const { openCapture } = useCapture();
  const [expanded, setExpanded] = React.useState(false);
  const listId = React.useId();
  const { stats, todo, tasks, locale } = data;
  const shown = expanded ? tasks : tasks.slice(0, TODAY_TASKS_MAX);
  const more = tasks.length > TODAY_TASKS_MAX;

  const items: StatItem[] = [
    { label: stats.active.label, value: stats.active.value, sub: stats.active.sub, href: stats.active.href },
    { label: stats.interviews.label, value: stats.interviews.value, sub: stats.interviews.sub, href: stats.interviews.href },
    {
      label: stats.earnings.label,
      value: stats.earnings.cents ?? "–",
      format: (n) => fmtMoney(n, stats.earnings.currency, locale),
      sub: stats.earnings.sub,
      progress: stats.earnings.progress,
      progressLabel: stats.earnings.progressLabel,
      href: stats.earnings.href,
    },
  ];

  const main = (
    <div className="flex min-w-0 flex-col">
      <StatStrip aria-label={stats.label} items={items} />
      <Section
        title={todo.title}
        meta={tasks.length ? todo.meta : undefined}
        action={
          more ? (
            <Button variant="link" size="sm" aria-expanded={expanded} aria-controls={listId} onClick={() => setExpanded((v) => !v)}>
              {expanded ? todo.seeLess : todo.seeAll.replace("{n}", String(tasks.length))}
            </Button>
          ) : undefined
        }
      >
        {tasks.length ? (
          <List id={listId} className="v2-stagger">
            {shown.map((task) => {
              const ic = ICON[task.kind];
              return (
                <Row
                  key={task.id}
                  leading={<RowIcon icon={ic.icon} tone={ic.tone} />}
                  title={task.title}
                  meta={task.meta}
                  actionLabel={task.action}
                  chevron
                  {...(task.href ? { href: task.href } : { onClick: () => openCapture("horas") })}
                />
              );
            })}
          </List>
        ) : (
          <p className="v2-body text-v2-fg-2">{todo.empty}</p>
        )}
      </Section>
      {forYou}
    </div>
  );

  return (
    <>
      <PageHeader variant="greeting" title={data.greeting} description={<StateLine segments={data.state} />} />
      {/* The grid is always there, so the task actions sit near their text even before APP-522 fills the aside. */}
      <div className="grid grid-cols-[minmax(0,1fr)] gap-7 @min-[900px]/app:grid-cols-[minmax(0,1.7fr)_minmax(0,1fr)] @min-[900px]/app:items-start">
        {main}
        {aside != null && <div className="flex min-w-0 flex-col">{aside}</div>}
      </div>
    </>
  );
}

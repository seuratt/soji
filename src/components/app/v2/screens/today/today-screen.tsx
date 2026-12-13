"use client";

import * as React from "react";
import { AlarmClock, Bookmark, CalendarClock, CircleCheck, CircleX, Clock, Ellipsis, FileCheck, Hourglass, ListChecks, Send, Sparkles, UserRoundCheck } from "lucide-react";
import { Menu, MenuContent, MenuItem, MenuTrigger } from "@/components/app/v2/ui/menu";
import { useUndoable } from "@/components/app/v2/hooks/use-undoable";
import { ActionRefused } from "@/components/app/v2/hooks/undoable";
import { useLayersCopy } from "@/components/app/v2/hooks/use-layers-copy";
import { resolveApplyReminder, undoApplyAnswer } from "@/app/actions/app-apply";
import { Banner } from "@/components/app/v2/ui/banner";
import { PageHeader } from "@/components/app/v2/ui/page-header";
import { StatStrip, type StatItem } from "@/components/app/v2/ui/stat-strip";
import { Section } from "@/components/app/v2/ui/section";
import { List } from "@/components/app/v2/ui/list";
import { Row, RowIcon } from "@/components/app/v2/ui/row";
import { Button } from "@/components/app/v2/ui/button";
import { useCapture } from "@/components/app/v2/capture/capture-provider";
import { fmtMoney } from "@/lib/app/format";
import { TODAY_TASKS_MAX, type Segment, type TodayTask, type TodayTaskKind } from "@/lib/app/today-tasks";
import type { WeekKind } from "@/lib/app/today-week";
import type { SojiJob } from "@/lib/app/jobs-feed";
import type { JOBS_COPY } from "@/lib/app/copy-jobs";
import { WeekAgenda } from "./week-agenda";
import { ForYou } from "./for-you";
import { MatchLevel } from "@/components/app/v2/ui/match-level";
import { FitScore } from "@/components/app/v2/ui/fit-score";
import type { MatchLevel as MatchLevelId } from "@/lib/app/onda-a";
import { AcademyRow } from "./academy-row";
import { GameToday } from "./game-today";
import { InviteCard } from "./invite-card";
import { logFollowup, undoFollowup } from "@/app/actions/app-gamification";
import type { GameData } from "@/lib/app/gamification/service";

/** Everything the screen shows, computed on the server (text in the account's locale and time zone: no hydration drift). */
export type TodayData = {
  locale: string;
  greeting: string;
  state: Segment[];
  /** APP-544: a line that follows the wizard's goal / start ("Queres começar já: …"); null when not answered. */
  goalLine?: string | null;
  /** APP-546 C: tip from the situation and the time searching. */
  tipLine?: string | null;
  /** APP-523 · free plan, until onboarding is done: "Configuração: N de 5 passos" + bar + Continuar (the page's primary). */
  setup: { label: string; title: string; progress: number; cta: string; href: string } | null;
  /** null on the free plan (APP-523, prototype: no numbers until there is something to count). */
  stats: {
    label: string;
    active: { label: string; value: number; sub?: string; href: string };
    interviews: { label: string; value: number; sub?: string; href: string };
    /** `cents` null = nothing logged this month and no goal: the value shows "–". */
    earnings: { label: string; cents: number | null; currency: string; sub?: string; progress?: number; progressLabel?: string; href: string };
  } | null;
  todo: { title: string; meta: string; seeAll: string; seeLess: string; empty: string };
  /** Every task, already sorted by urgency (`pickTasks`). The screen shows the first 5. */
  tasks: TodayTask[];
  /** APP-522 · Esta semana: today plus the days with something (≤ 5 days). null when it could not be loaded. */
  week: {
    title: string;
    label: string;
    agenda: string;
    agendaHref: string;
    todayEmpty: string;
    /** "+N dias com eventos" when the 5-day cap hid days (QA M1), else null. */
    more: string | null;
    days: { date: string; isToday: boolean; weekday: string; day: string; full: string; events: { id: string; kind: WeekKind; text: string; href?: string }[] }[];
  } | null;
  /**
   * Onda C · "As tuas 3 vagas de hoje": three of the person's fits, new ones first, rotating daily. The free plan sees the
   * level in words only; paid plans see the %. Replaces "Vagas para ti" while it is shown.
   */
  today3?: {
    title: string; meta: string; seeAll: string; allHref: string; lockedLabel: string;
    jobs: { slug: string; title: string; company: string; href: string; level: MatchLevelId; levelShort: string; levelLabel: string; score: number | null }[];
  } | null;
  /** APP-522 · Vagas para ti: the first 4 picks (no score on the row). */
  forYou: {
    title: string; seeAll: string; allHref: string; empty: string; emptyLink: string; emptyHref: string; now: string; jobs: SojiJob[]; total: number;
    /** APP-523 · free plan: rows locked (no eligibility, no score) and the invite row to the 7 free days at the end. */
    locked?: boolean;
    invite?: { title: string; meta: string; trial: string; pro: string };
  } | null;
  /** APP-522 · Academy: the module of the next step, only with access. */
  academy: { title: string; module: string; meta: string; href: string } | null;
  /** APP-554 · missions + weekly ring (and the rejection card). Absent/null while the game is off or hidden: Hoje is unchanged. */
  game?: GameData | null;
  /** Links used by the game section. */
  gameLinks?: { progress: string; applications: string; base: string };
  /** Invites (spec 2026-12-07): the closable card, only while invites are live and the person has not closed it. */
  invite?: { href: string } | null;
};

const ICON: Record<TodayTaskKind, { icon: React.ReactNode; tone: "neutral" | "brand" | "warn" | "ok" }> = {
  event: { icon: <CalendarClock />, tone: "brand" },
  reminder: { icon: <AlarmClock />, tone: "neutral" },
  followup: { icon: <Send />, tone: "warn" },
  applyLater: { icon: <Hourglass />, tone: "warn" },
  prep: { icon: <Sparkles />, tone: "brand" },
  hours: { icon: <Clock />, tone: "neutral" },
  picks: { icon: <ListChecks />, tone: "brand" },
  save: { icon: <Bookmark />, tone: "brand" },
  cvcheck: { icon: <FileCheck />, tone: "neutral" },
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
 * action in one tap). APP-522 adds Vagas para ti (under Para fazer) and, in the right column from 900 px, Esta semana
 * and Academy. On phones one column in reading order: numbers, Para fazer, Vagas para ti, Esta semana, Academy.
 */
export function TodayScreen({ data, jobsCopy }: { data: TodayData; jobsCopy: (typeof JOBS_COPY)["en"] }) {
  const { openCapture } = useCapture();
  const [expanded, setExpanded] = React.useState(false);
  const listId = React.useId();
  const { stats, todo, tasks, locale } = data;
  const shown = expanded ? tasks : tasks.slice(0, TODAY_TASKS_MAX);
  const more = tasks.length > TODAY_TASKS_MAX;
  // APP-552 · reminder rows acted on here leave the list at once (Desfazer brings them back).
  const [gone, setGone] = React.useState<string[]>([]);
  const run = useUndoable();
  const layers = useLayersCopy();
  const resolve = (task: TodayTask, action: "applied" | "drop") => {
    const a = task.applyLater!;
    let token: string | undefined;
    void run({
      do: async () => {
        const r = await resolveApplyReminder({ id: a.appId, action });
        if (!r.ok) throw new Error(r.error);
        token = r.undo;
        setGone((g) => [...g, task.id]);
      },
      undo: async () => {
        const u = token ? await undoApplyAnswer({ id: a.appId, token, reminder: true }) : null;
        if (!u || !u.ok) throw new Error("undo");
        setGone((g) => g.filter((x) => x !== task.id));
      },
      message: action === "applied" ? a.appliedToast : a.dropToast,
      undoneMessage: a.undone,
      errorMessage: a.error,
    });
  };
  // APP-554 · "Fiz follow-up": the row leaves the list (the reminder moves 7 days on); Desfazer brings it back.
  const followedUp = (task: TodayTask) => {
    const f = task.followup!;
    let token: string | undefined;
    void run({
      do: async () => {
        const r = await logFollowup(f.appId);
        if (!r.ok) throw r.error === "not_due" ? new ActionRefused(f.notDue) : new Error(r.error);
        token = r.undo;
        setGone((g) => [...g, task.id]);
      },
      undo: async () => {
        const u = token ? await undoFollowup(token) : null;
        if (!u || !u.ok) throw new Error("undo");
        setGone((g) => g.filter((x) => x !== task.id));
      },
      message: f.done,
      undoneMessage: f.undone,
      errorMessage: f.error,
    });
  };

  const items: StatItem[] = !stats ? [] : [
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
      {stats && <StatStrip aria-label={stats.label} items={items} />}
      {data.game && data.gameLinks && <GameToday game={data.game} locale={locale} links={data.gameLinks} />}
      {data.today3 && data.today3.jobs.length > 0 && (
        <Section
          id="today3"
          title={data.today3.title}
          action={
            <Button asChild variant="link" size="sm">
              <a href={data.today3.allHref}>{data.today3.seeAll}</a>
            </Button>
          }
        >
          <p className="v2-meta mb-2">{data.today3.meta}</p>
          <List>
            {data.today3.jobs.map((j) => (
              <Row
                key={j.slug}
                href={j.href}
                title={j.title}
                meta={[j.company]}
                chevron
                trailing={
                  j.score != null ? (
                    <FitScore score={j.score} text={`${j.score} %`} label={`${j.levelLabel} · ${j.score} %`} />
                  ) : (
                    <MatchLevel level={j.level} text={j.levelShort} label={j.levelLabel} locked lockedLabel={data.today3!.lockedLabel} />
                  )
                }
              />
            ))}
          </List>
        </Section>
      )}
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
            {shown.filter((task) => !gone.includes(task.id)).map((task) => {
              const ic = ICON[task.kind];
              return (
                <Row
                  key={task.id}
                  leading={<RowIcon icon={ic.icon} tone={ic.tone} />}
                  title={task.title}
                  meta={task.meta}
                  actionLabel={task.action}
                  chevron
                  hoverActions={
                    task.applyLater ? (
                      <Menu>
                        <MenuTrigger asChild>
                          <Button variant="icon" aria-label={`${layers.moreActions} · ${task.title}`}>
                            <Ellipsis aria-hidden />
                          </Button>
                        </MenuTrigger>
                        <MenuContent>
                          <MenuItem icon={<CircleCheck />} onSelect={() => resolve(task, "applied")}>
                            {task.applyLater.applied}
                          </MenuItem>
                          <MenuItem icon={<CircleX />} onSelect={() => resolve(task, "drop")}>
                            {task.applyLater.drop}
                          </MenuItem>
                        </MenuContent>
                      </Menu>
                    ) : task.followup ? (
                      <Menu>
                        <MenuTrigger asChild>
                          <Button variant="icon" aria-label={`${layers.moreActions} · ${task.title}`}>
                            <Ellipsis aria-hidden />
                          </Button>
                        </MenuTrigger>
                        <MenuContent>
                          <MenuItem icon={<CircleCheck />} onSelect={() => followedUp(task)}>
                            {task.followup.action}
                          </MenuItem>
                        </MenuContent>
                      </Menu>
                    ) : undefined
                  }
                  {...(task.href ? { href: task.href } : { onClick: () => openCapture("horas") })}
                />
              );
            })}
          </List>
        ) : (
          <p className="v2-body text-v2-fg-2">{todo.empty}</p>
        )}
      </Section>
      {data.forYou && !data.today3?.jobs.length && <ForYou data={data.forYou} c={jobsCopy} locale={locale} />}
    </div>
  );
  const aside = data.week || data.academy || data.invite ? (
    <>
      {data.week && <WeekAgenda week={data.week} />}
      {data.academy && <AcademyRow academy={data.academy} />}
      {data.invite && <InviteCard locale={locale} href={data.invite.href} />}
    </>
  ) : null;

  return (
    <>
      <PageHeader
        variant="greeting"
        title={data.greeting}
        description={
          <>
            <StateLine segments={data.state} />
            {data.goalLine ? <span className="v2-meta mt-1 block">{data.goalLine}</span> : null}
            {data.tipLine ? <span className="v2-meta mt-1 block">{data.tipLine}</span> : null}
          </>
        }
      />
      {data.setup && (
        <Banner
          aria-label={data.setup.label}
          icon={<ListChecks />}
          title={data.setup.title}
          progress={data.setup.progress}
          progressLabel={data.setup.title}
          action={{ label: data.setup.cta, href: data.setup.href }}
        />
      )}
      <div className="grid grid-cols-[minmax(0,1fr)] gap-7 @min-[900px]/app:grid-cols-[minmax(0,1.7fr)_minmax(0,1fr)] @min-[900px]/app:items-start">
        {main}
        {aside != null && <div className="flex min-w-0 flex-col">{aside}</div>}
      </div>
    </>
  );
}

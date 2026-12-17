"use client";

import { LockedStrong } from "@/components/app/v2/screens/jobs/locked-strong";
import { AviBar } from "@/components/app/v2/screens/avi/avi-bar";
import type { AviBarData } from "@/lib/app/avi/bar";
import { MatchRingLocked } from "@/components/app/v2/ui/match-ring";
import * as React from "react";
import Link from "next/link";
import { AlarmClock, CalendarClock, Clock, FileUp, Hourglass, Search, Send, Sparkles } from "lucide-react";
import { Banner } from "@/components/app/v2/ui/banner";
import { PageHeader } from "@/components/app/v2/ui/page-header";
import { Section } from "@/components/app/v2/ui/section";
import { List } from "@/components/app/v2/ui/list";
import { Row } from "@/components/app/v2/ui/row";
import { Button } from "@/components/app/v2/ui/button";
import { useCapture } from "@/components/app/v2/capture/capture-provider";
import type { UrgentKind } from "@/lib/app/today-tasks";
import type { WeekKind } from "@/lib/app/today-week";
import type { SojiJob } from "@/lib/app/jobs-feed";
import type { JOBS_COPY } from "@/lib/app/copy-jobs";
import { ForYou } from "./for-you";
import { UpNext } from "./up-next";
import { FitScore } from "@/components/app/v2/ui/fit-score";
import type { MatchLevel as MatchLevelId } from "@/lib/app/onda-a";
import { AcademyRow } from "./academy-row";
import { GameToday } from "./game-today";
import { InviteCard } from "./invite-card";
import type { GameData } from "@/lib/app/gamification/service";

/**
 * Distill 2026-12-13 (Pedro): Hoje's one next step, with ONE primary button.
 * `setup` (no CV / wizard open) → the wizard; `task` → the most urgent real task (`urgent` says which kind, for the
 * icon); `jobs` → "Ver vagas para ti". No `href` = log hours (the screen opens Registar · Horas).
 */
export type TodayNext = {
  kind: "setup" | "task" | "jobs";
  urgent?: UrgentKind;
  title: string;
  body: string;
  cta: string;
  href?: string;
  /** Set-up progress (0–100) while the wizard is open, and its words ("Configuração: 1 de 3 passos"). */
  progress?: number;
  progressLabel?: string;
};

/** Everything the screen shows, computed on the server (text in the account's locale and time zone: no hydration drift). */
export type TodayData = {
  locale: string;
  greeting: string;
  next: TodayNext;
  /** At least one application past "Guardada": missions, Academy and the invite card wait until then. */
  hasApplications: boolean;
  /**
   * Onda C · "As tuas 3 vagas de hoje": three of the person's fits, new ones first, rotating daily. The free plan sees the
   * level in words only; paid plans see the %. Replaces "Vagas para ti" while it is shown.
   */
  today3?: {
    title: string; meta: string; seeAll: string; allHref: string; lockedLabel: string;
    /** Pedro 14/12: strong matches past the best 2 on the free plan (count only). */
    locked?: { count: number; href: string; copy: { lockedStrong: string; lockedStrongOne: string; lockedStrongCta: string; lockedRowLabel: string } } | null;
    jobs: { slug: string; title: string; company: string; href: string; level: MatchLevelId; levelShort: string; levelLabel: string; score: number | null }[];
  } | null;
  /** APP-522 · Vagas para ti: the first 3 picks (free plan: the newest real jobs, locked). */
  forYou: {
    title: string; seeAll: string; allHref: string; empty: string; emptyLink: string; emptyHref: string; now: string; jobs: SojiJob[]; total: number;
    /** APP-523 · free plan: rows locked (no eligibility, no score). */
    locked?: boolean;
  } | null;
  /** "A seguir": the next dated real items (≤ 4); null when there is none (no empty agenda). */
  upNext: {
    title: string;
    agenda: string;
    agendaHref: string;
    items: { id: string; kind: WeekKind; date: string; when: string; whenFull: string; text: string; href?: string }[];
  } | null;
  /** APP-522 · Academy: the module of the next step, only with access. */
  academy: { title: string; module: string; meta: string; href: string } | null;
  /** APP-554 · missions + weekly ring (and the rejection card). Absent/null while the game is off or hidden. */
  game?: GameData | null;
  /** Links used by the game section. */
  gameLinks?: { progress: string; applications: string; base: string };
  /** Invites (spec 2026-12-07): the closable card, only while invites are live and the person has not closed it. */
  invite?: { href: string } | null;
};

const TASK_ICON: Record<UrgentKind, React.ReactNode> = {
  event: <CalendarClock />,
  reminder: <AlarmClock />,
  followup: <Send />,
  applyLater: <Hourglass />,
  prep: <Sparkles />,
  hours: <Clock />,
};

function NextStep({ next }: { next: TodayNext }) {
  const { openCapture } = useCapture();
  const icon = next.kind === "setup" ? <FileUp /> : next.kind === "task" && next.urgent ? TASK_ICON[next.urgent] : <Search />;
  return (
    <Banner
      aria-label={next.title}
      icon={icon}
      title={
        <>
          {next.title}
          <span className="v2-meta mt-0.5 block font-normal">{next.body}</span>
        </>
      }
      progress={next.progress}
      progressLabel={next.progressLabel}
      action={next.href ? { label: next.cta, href: next.href } : { label: next.cta, onClick: () => openCapture("horas") }}
    />
  );
}

/**
 * Hoje (APP-521/522; distill 2026-12-13, Pedro): one column, at most 640 px, centred. The greeting, ONE next-step block
 * with ONE primary button, 3 jobs "Para ti" with "Ver todas", then "A seguir" only when it has real dated items. Missions,
 * Academy and the invite card wait until the person has at least one application. Gone: the "Para fazer" list, the
 * numbers (Resumo), the empty agenda, the Pro invite row and the right column.
 */
export function TodayScreen({ data, jobsCopy, avi }: { data: TodayData; jobsCopy: (typeof JOBS_COPY)["en"]; /** Avi agent (avi_agent switch): the bar sits under the next step. */ avi?: AviBarData | null }) {
  const { locale } = data;
  const later = data.hasApplications;
  const t3 = data.today3?.jobs.length ? data.today3 : null;
  return (
    <div className="mx-auto flex w-full max-w-[640px] min-w-0 flex-col">
      <PageHeader variant="greeting" title={data.greeting} />
      <NextStep next={data.next} />
      {avi && <AviBar data={avi} />}
      {t3 ? (
        <Section
          id="today3"
          title={t3.title}
          action={
            <Button asChild variant="link" size="sm">
              <Link href={t3.allHref}>{t3.seeAll}</Link>
            </Button>
          }
        >
          <List className="v2-stagger v2-stagger--slow">
            {t3.jobs.map((j) => (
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
                    <MatchRingLocked label={t3.lockedLabel} />
                  )
                }
              />
            ))}
            {t3.locked && <LockedStrong count={t3.locked.count} href={t3.locked.href} copy={t3.locked.copy} rows={1} />}
          </List>
        </Section>
      ) : (
        data.forYou && <ForYou data={data.forYou} c={jobsCopy} locale={locale} />
      )}
      {data.upNext && <UpNext data={data.upNext} />}
      {later && data.game && data.gameLinks && <GameToday game={data.game} locale={locale} links={data.gameLinks} />}
      {later && data.academy && <AcademyRow academy={data.academy} />}
      {later && data.invite && <InviteCard locale={locale} href={data.invite.href} />}
    </div>
  );
}

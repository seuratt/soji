"use client";

import * as React from "react";
import Link from "next/link";
import { Flag, Trophy } from "lucide-react";
import { PageHeader } from "@/components/app/v2/ui/page-header";
import { Section } from "@/components/app/v2/ui/section";
import { List } from "@/components/app/v2/ui/list";
import { Row, RowIcon } from "@/components/app/v2/ui/row";
import { Button } from "@/components/app/v2/ui/button";
import { Mascot } from "@/components/app/v2/ui/mascot";
import { JourneyPath } from "@/components/app/v2/ui/journey-path";
import { StreakFlame, streakState } from "@/components/app/v2/ui/streak-flame";
import { StreakCalendar, type CalendarCell } from "@/components/app/v2/ui/streak-calendar";
import { LevelMeter } from "@/components/app/v2/ui/level-meter";
import { fmtDate } from "@/lib/app/format";
import { fillGame, pluralGame } from "@/lib/app/copy-gamification";
import type { MilestoneKey } from "@/lib/app/gamification/engine";
import type { GameData } from "@/lib/app/gamification/service";
import { coachLine, gameCopy, Missions, PauseControl, RejectionCard, WeekGoal } from "./game-parts";
import { GameMilestone } from "./game-milestones";
import { InviteSection, LeagueSection, PeerCard } from "./phase2-parts";
import type { LeagueView, PeerView } from "@/lib/app/gamification/phase2-service";
import type { InvitePageData } from "@/lib/app/invites/service";

/**
 * Progresso (APP-554): the journey path (perfil → primeiras candidaturas → entrevista → oferta → primeiro pagamento),
 * the daily streak with freezes and its calendar, the weekly goal, today's missions, the level and the milestones, each
 * with a useful tip. A milestone reached now plays the existing Celebrate (decided by the server) and its path node pops.
 */
export type ProgressPhase2 = { league: LeagueView; peers: PeerView; invite: InvitePageData | null; origin: string };

export function ProgressScreen({ game, locale, links, phase2 }: { game: GameData; locale: string; links: { settings: string; applications: string; base: string }; phase2?: ProgressPhase2 }) {
  const c = gameCopy(locale);
  const [justUnlocked, setJustUnlocked] = React.useState<MilestoneKey | null>(null);
  const s = game.streak;
  const state = streakState(s.todayDone, s.paused);
  const streakText = `${s.days ? pluralGame(s.days, c.bar.streak, locale) : c.bar.streakZero}, ${s.paused ? c.bar.paused : s.todayDone ? c.bar.todayDone : c.bar.todayPending}`;
  const current = game.path.find((n) => n.state === "current");

  const weekdays = game.calendar[0]!.map((d) => {
    const name = new Intl.DateTimeFormat(locale === "en" ? "en-GB" : locale === "es" ? "es-ES" : "pt-PT", { weekday: "short", timeZone: "UTC" }).format(new Date(`${d.day}T12:00:00Z`));
    return name.replace(/\.$/, "").slice(0, 3);
  });
  const now = new Date(`${game.today}T12:00:00Z`);
  const weeks: CalendarCell[][] = game.calendar.map((w) =>
    w.map((d) => ({
      day: d.day,
      num: String(Number(d.day.slice(8, 10))),
      state: d.state,
      label: `${fmtDate(`${d.day}T12:00:00Z`, "list", locale, { timeZone: "UTC", now })}: ${c.streak.legend[d.state]}`,
    })),
  );
  const tag = locale === "en" ? "en-GB" : locale === "es" ? "es-ES" : "pt-PT";
  const months = [...new Set(game.calendar.flat().filter((d) => d.state !== "future" || d.day <= game.today).map((d) => new Intl.DateTimeFormat(tag, { month: "long", timeZone: "UTC" }).format(new Date(`${d.day}T12:00:00Z`))))];
  const monthLabel = months.length > 1 ? `${months[0]} – ${months[months.length - 1]}` : (months[0] ?? "");
  const legend = (["active", "frozen", "paused", "missed", "today"] as const).map((k) => ({ state: k, label: c.streak.legend[k] }));

  return (
    <>
      <PageHeader title={c.progress.title} description={c.progress.description} />
      <GameMilestone locale={locale} base={links.base} sound={game.prefs.sound} pending={game.pending} onShown={setJustUnlocked} />
      {!game.fresh && (
        <div className="v2-coach v2-coach--top">
          <Mascot pose={coachLine(game, locale).pose} size="coach" />
          <p className="v2-body v2-coach-text">{coachLine(game, locale).text}</p>
        </div>
      )}
      {game.fresh && (
        <div className="v2-game-note v2-game-welcome" data-tone="welcome">
          <Mascot pose="acenar" size="coach" />
          <div className="v2-game-note-text">
            <p className="v2-label">{c.progress.welcomeTitle}</p>
            <p className="v2-body">{c.progress.welcome}</p>
          </div>
        </div>
      )}
      <RejectionCard game={game} locale={locale} applicationsHref={links.applications} />
      <div className="v2-progress-grid">
        <div className="flex min-w-0 flex-col">
          <Section title={c.streak.title}>
            <div className="v2-game-streak">
              <StreakFlame
                size="lg"
                days={s.days}
                state={state}
                label={streakText}
                freezes={s.freezes}
                freezesLabel={pluralGame(s.freezes, c.streak.freezes, locale)}
              />
              <div className="v2-game-streak-text">
                <p className="v2-label">{s.days ? pluralGame(s.days, c.bar.streak, locale) : c.bar.streakZero}</p>
                <p className="v2-meta">{s.paused ? c.bar.paused : s.todayDone ? c.bar.todayDone : c.bar.todayPending} · {fillGame(c.streak.best, { n: s.best })}</p>
                <p className="v2-meta">{s.freezes ? `${pluralGame(s.freezes, c.streak.freezes, locale)}.` : c.streak.freezesNone} {c.streak.freezesHow}</p>
              </div>
            </div>
            <PauseControl game={game} locale={locale} />
            <StreakCalendar weeks={weeks} weekdays={weekdays} caption={c.streak.calendar} month={monthLabel} legend={legend} />
          </Section>
          <Section title={c.week.title}>
            <WeekGoal game={game} locale={locale} />
          </Section>
          {phase2 && <LeagueSection league={phase2.league} locale={locale} />}
          {phase2?.peers && <PeerCard peers={phase2.peers} locale={locale} />}
          <Section title={c.progress.level}>
            <LevelMeter
              level={fillGame(c.progress.levelN, { n: game.xp.level })}
              xp={fillGame(c.progress.xpTotal, { xp: game.xp.total })}
              progress={game.xp.progress}
              left={fillGame(c.progress.toNext, { left: Math.max(0, game.xp.to - game.xp.total), next: game.xp.level + 1 })}
            />
            <details className="v2-game-rules">
              <summary className="v2-label">{c.progress.xpHow}</summary>
              <ul>
                {c.progress.xpRules.map((r) => (
                  <li key={r} className="v2-meta">{r}</li>
                ))}
              </ul>
            </details>
          </Section>
          <p className="v2-meta v2-game-settings">
            {c.progress.settings}{" "}
            <Button variant="link" size="sm" asChild>
              <Link href={links.settings}>{c.progress.openSettings}</Link>
            </Button>
          </p>
        </div>
        <div className="flex min-w-0 flex-col">
          <Section title={c.progress.path} meta={current ? fillGame(c.progress.pathNow, { node: c.progress.nodes[current.key] }) : undefined}>
            <JourneyPath
              label={c.progress.path}
              justUnlocked={justUnlocked}
              nodes={game.path.map((n) => ({ key: n.key, label: c.progress.nodes[n.key], state: n.state, stateLabel: c.progress.pathState[n.state] }))}
            />
          </Section>
          <Section title={c.missions.title} meta={fillGame(c.missions.meta, { done: game.missions.done })}>
            <Missions game={game} locale={locale} coach={false} />
          </Section>
          <Section title={c.progress.milestones}>
            <List>
              {game.milestones.map((m) => (
                <Row
                  key={m.key}
                  leading={<RowIcon icon={m.reached ? <Trophy /> : <Flag />} tone={m.reached ? "brand" : "neutral"} />}
                  title={m.reached ? c.milestone[m.key].title : c.progress.nodes[m.key]}
                  meta={m.reached ? c.milestone[m.key].tip : c.progress.pathState.todo}
                  className={m.reached ? undefined : "v2-milestone--locked"}
                />
              ))}
            </List>
          </Section>
          {phase2?.invite && <InviteSection invite={phase2.invite} locale={locale} href={`${links.base}/referrals`} />}
        </div>
      </div>
    </>
  );
}

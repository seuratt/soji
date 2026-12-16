"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Check, Circle, Target, GraduationCap } from "lucide-react";
import { PageHeader } from "@/components/app/v2/ui/page-header";
import { MascotSay } from "@/components/app/v2/ui/mascot-say";
import { PathTrail, type TrailItem, type TrailUnit } from "@/components/app/v2/ui/path-trail";
import { StreakFlame, streakState } from "@/components/app/v2/ui/streak-flame";
import { toast } from "@/components/app/v2/ui/toast";
import { playConfetti } from "@/components/app/v2/ui/celebrate";
import { openPathChest } from "@/app/actions/app-avi-path";
import { fillAvi } from "@/lib/app/copy-avi";
import type { AviPathCopy } from "@/lib/app/copy-avi-path";
import type { PathDest, PathNodeView, PathView } from "@/lib/app/avi/path";
import { lessonById } from "@/lib/app/avi/lessons-content";
import { dailyReview } from "@/lib/app/avi/lessons";
import { appLocale } from "@/lib/app/copy";
import type { GameData } from "@/lib/app/gamification/service";
import { gameCopy, RejectionCard } from "../progress/game-parts";
import { GameMilestone } from "../progress/game-milestones";
import { SummaryCard } from "../progress/phase2-parts";
import { UpNext } from "./up-next";
import type { TodayData } from "./today-screen";

/**
 * Avi fase 2 · Hoje as "O Caminho" (Pedro's poll 15/12): greeting, Avi's line for the next step, a compact strip (streak,
 * weekly goal, today's 3 missions), the path, and "A seguir" (real dated items) below. Chests open here; the server
 * re-checks everything (openPathChest).
 */
export function PathToday({
  data,
  path,
  t,
  hrefs,
  monthCredits, lessonToday, social }: {
  data: Pick<TodayData, "locale" | "greeting" | "upNext" | "game" | "gameLinks">;
  path: PathView;
  t: AviPathCopy;
  hrefs: Record<PathDest, string>;
  monthCredits: number;
  /** Fase 4 · a micro-lesson was done today (the daily review chip shows it as done). */
  lessonToday?: boolean;
  /** Fase 6 · league card / invite and the two-person streak (rendered on the server side of the page). */
  social?: React.ReactNode;
}) {
  const router = useRouter();
  const [busy, setBusy] = React.useState<string | null>(null);
  const { locale, game } = data;

  const week = game?.week ?? { goal: 3, done: 0 };
  const lessonTitle = (id: string) => lessonById(id)?.t[appLocale(locale)].title ?? id;
  const nodeHref = (n: PathNodeView) => (n.lesson ? `${hrefs.lesson}/${n.lesson}` : hrefs[n.dest]);
  const nodeLabel = (n: PathNodeView) => {
    if (n.lesson) return fillAvi(t.nodes.lesson, { title: lessonTitle(n.lesson) });
    if (n.key.startsWith("apply")) return fillAvi(t.nodes.apply, { n: n.key.slice(5) });
    if (n.key.startsWith("week")) return fillAvi(t.nodes.week, { done: n.count?.target ?? 0, goal: week.goal });
    return t.nodes[n.key as keyof typeof t.nodes];
  };

  // Keep the path short: finished units and units past the next one show only their header. The first locked chest says
  // why it is locked; the others just say "closed".
  const at = Math.max(0, path.units.findIndex((u) => u.state === "current"));
  const hintKey = path.hasApplied ? null : (path.units.flatMap((u) => u.items).find((i) => i.type === "chest" && i.chest.state === "locked") as { chest: { key: string } } | undefined)?.chest.key ?? null;
  const units: TrailUnit[] = path.units.map((u, ui) => ({
    // A unit with a chest still to open never collapses (the chest must stay reachable).
    collapsed: !u.items.some((i) => i.type === "chest" && i.chest.state === "ready") && (u.state === "done" || ui > at + 1),
    summary: u.state === "done" ? t.unitDone : fillAvi(t.unitSteps, { n: u.items.filter((i) => i.type === "node").length }),
    key: u.key,
    eyebrow: fillAvi(t.unitN, { n: u.index }),
    name: t.units[u.key].name,
    body: fillAvi(t.units[u.key].body, { goal: week.goal }),
    state: u.state,
    items: u.items.map((it): TrailItem =>
      it.type === "node"
        ? { type: "node", key: it.node.key, label: nodeLabel(it.node), state: it.node.state, stateLabel: t.state[it.node.state], href: nodeHref(it.node) }
        : {
            type: "chest",
            key: it.chest.key,
            label: t.chest.open,
            state: it.chest.state,
            stateLabel: it.chest.state === "locked" ? t.chest.locked : it.chest.state === "old" ? t.chest.old : it.chest.state === "opened" ? t.chest.opened : t.chest.ready,
            hint: it.chest.key === hintKey ? t.chest.needsApply : undefined,
          },
    ),
  }));

  const coach = coachFor(path, t, week, lessonTitle);

  const open = async (key: string) => {
    setBusy(key);
    try {
      const r = await openPathChest(key);
      if (r.ok) {
        if (r.credit > 0) {
          playConfetti();
          toast.success(t.chest.credit);
        } else toast.success(t.chest.capped);
        router.refresh();
      } else if (r.error !== "signed_out") toast.error(t.chest.failed);
    } catch {
      toast.error(t.chest.failed);
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="mx-auto flex w-full max-w-[640px] min-w-0 flex-col">
      <PageHeader variant="greeting" title={data.greeting} />
      {game && data.gameLinks && (
        <Strip
          game={game}
          locale={locale}
          t={t}
          progressHref={data.gameLinks.progress}
          review={path.units.find((u) => u.key === "interview")?.state === "done" ? { title: lessonTitle(dailyReview(game.today)), href: `${hrefs.lesson}/${dailyReview(game.today)}`, done: !!lessonToday } : null}
        />
      )}
      {game?.summary && data.gameLinks && <SummaryCard summary={game.summary} locale={locale} progressHref={data.gameLinks.progress} />}
      <MascotSay pose={coach.pose} live>
        {coach.text}
      </MascotSay>
      {social}
      {game && data.gameLinks && <RejectionCard game={game} locale={locale} applicationsHref={data.gameLinks.applications} />}
      <h2 className="v2-sr-only">{t.title}</h2>
      <PathTrail units={units} startLabel={t.start} onOpenChest={open} busyChest={busy} label={t.title} />
      <p className="v2-path-month">{fillAvi(t.chest.month, { n: monthCredits })}</p>
      {data.upNext && <UpNext data={data.upNext} />}
      {game && data.gameLinks && <GameMilestone locale={locale} base={data.gameLinks.base} sound={game.prefs.sound} pending={game.pending} />}
    </div>
  );
}

/** Avi's line: a ready chest first, then the next step; the whole path walked = the weekly line. */
export function coachFor(path: PathView, t: AviPathCopy, week: { goal: number; done: number }, lessonTitle: (id: string) => string = (id) => id): { text: string; pose: "bau" | "acenar" | "pensar" | "lembrar" | "celebrar" | "chama" } {
  if (path.readyChests.length) return { text: t.coach.chest, pose: "bau" };
  const n = path.current;
  if (!n) return week.done >= week.goal ? { text: t.coach.weekDone, pose: "celebrar" } : { text: t.coach.allDone, pose: "celebrar" };
  if (n.key.startsWith("apply")) return { text: fillAvi(t.coach.apply, { n: n.key.slice(5) }), pose: "chama" };
  if (n.key.startsWith("week")) return { text: fillAvi(t.coach.week, { done: week.done, goal: week.goal }), pose: "chama" };
  if (n.lesson) return { text: fillAvi(t.coach.lesson, { title: lessonTitle(n.lesson) }), pose: "pensar" };
  const pose = n.key === "profile" ? "acenar" : n.key === "answer1" || n.key === "practice1" ? "pensar" : "lembrar";
  return { text: fillAvi(t.coach[n.key as "profile"], { done: n.count?.done ?? 0 }), pose };
}

function Strip({ game, locale, t, progressHref, review }: { game: GameData; locale: string; t: AviPathCopy; progressHref: string; review: { title: string; href: string; done: boolean } | null }) {
  const c = gameCopy(locale);
  const days = game.streak.days;
  const streakText = days === 1 ? t.strip.streakOne : fillAvi(t.strip.streak, { n: days });
  return (
    <div className="v2-path-strip">
      <Link href={progressHref} className="v2-path-chip" aria-label={`${streakText} · ${t.strip.progress}`}>
        <StreakFlame days={days} state={streakState(game.streak.todayDone, game.streak.paused)} label={streakText} />
      </Link>
      <Link href={progressHref} className="v2-path-chip">
        <Target aria-hidden="true" />
        {fillAvi(t.strip.week, { done: game.week.done, goal: game.week.goal })}
      </Link>
      {/* Fase 4: once the Entrevista unit is walked, one review lesson a day (same for everyone that day). */}
      {review && (
        <Link href={review.href} className="v2-path-chip" data-done={review.done ? "" : undefined}>
          {review.done ? <Check aria-hidden="true" /> : <GraduationCap aria-hidden="true" />}
          {review.done ? t.strip.reviewDone : fillAvi(t.strip.review, { title: review.title })}
        </Link>
      )}
      <div className="v2-path-missions">
        <p className="v2-label">{t.strip.missions}</p>
        <ul>
          {game.missions.items.map((m) => {
            const done = m.done >= m.target;
            return (
              <li key={m.kind}>
                <Link href={m.href} data-done={done ? "" : undefined}>
                  {done ? <Check aria-hidden="true" /> : <Circle aria-hidden="true" />}
                  {c.missions.names[m.kind]}
                  <span className="v2-sr-only">{done ? `, ${c.missions.done}` : ""}</span>
                </Link>
              </li>
            );
          })}
        </ul>
      </div>
    </div>
  );
}

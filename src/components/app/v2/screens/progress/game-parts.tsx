"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Check, Target } from "lucide-react";
import { Button } from "@/components/app/v2/ui/button";
import { ProgressRing } from "@/components/app/v2/ui/progress-ring";
import { Mascot } from "@/components/app/v2/ui/mascot";
import { MissionCard } from "@/components/app/v2/ui/mission-card";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/app/v2/ui/dialog";
import { Field, Input } from "@/components/app/v2/ui/field";
import { toast } from "@/components/app/v2/ui/toast";
import { celebrate } from "@/components/app/v2/celebrate/celebrations";
import { setGamePause, setWeeklyGoal } from "@/app/actions/app-gamification";
import { fillGame, GAME_COPY, pluralGame, type GameCopy } from "@/lib/app/copy-gamification";
import { appLocale } from "@/lib/app/copy";
import { fmtDate } from "@/lib/app/format";
import { GOAL_MAX, GOAL_MIN } from "@/lib/app/gamification/engine";
import type { GameData } from "@/lib/app/gamification/service";

/** APP-554 · pieces shared by Hoje and Progresso (weekly ring with the goal dialog, missions + chest, rejection card). */
export const gameCopy = (locale: string): GameCopy => GAME_COPY[appLocale(locale)];

export function WeekGoal({ game, locale, compact }: { game: GameData; locale: string; compact?: boolean }) {
  const c = gameCopy(locale).week;
  const [open, setOpen] = React.useState(false);
  const w = game.week;
  const pct = Math.round((Math.min(w.done, w.goal) / w.goal) * 100);
  const sentence = fillGame(c.ring, { done: w.done, goal: w.goal });
  // M1: "ganhaste um congelamento" only when the count grew; at 2 already, say so.
  // Motion M15: ask the server once the week is met; it checks the real count and celebrates once per week.
  React.useEffect(() => {
    if (w.met) void celebrate("week-goal", null, locale);
  }, [w.met, locale]);
  const note = w.met ? (w.earnedFreeze ? c.doneFreeze : w.freezesFull ? c.doneFull : c.done) : !w.chosen ? fillGame(c.suggestion, { n: w.suggested }) : null;
  return (
    <div className={compact ? "v2-game-week v2-game-week--compact" : "v2-game-week"} data-met={w.met ? "" : undefined}>
      <span className="v2-game-week-ring">
        <ProgressRing value={pct} size="lg" text={`${w.done}/${w.goal}`} />
        {/* Motion M15: the weekly goal is a badge + toast, never confetti (Pedro 05/12). */}
        {w.met && (
          <span className="v2-game-week-badge" aria-hidden="true">
            <Check />
          </span>
        )}
      </span>
      <div className="v2-game-week-text">
        {compact && <p className="v2-label">{c.title}</p>}
        <p className="v2-body">{sentence}</p>
        {note && <p className="v2-meta">{note}</p>}
        {!compact && <p className="v2-meta">{c.counts}</p>}
        <Button variant="link" size="sm" className="v2-game-week-btn" onClick={() => setOpen(true)}>
          <Target aria-hidden="true" />
          {w.chosen ? c.change : c.choose}
        </Button>
      </div>
      {open && <GoalDialog c={c} initial={w.goal} onClose={() => setOpen(false)} />}
    </div>
  );
}

function GoalDialog({ c, initial, onClose }: { c: GameCopy["week"]; initial: number; onClose: () => void }) {
  const router = useRouter();
  const [value, setValue] = React.useState(String(initial));
  const [error, setError] = React.useState<string | null>(null);
  const [pending, setPending] = React.useState(false);
  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    const n = Number(value);
    if (!Number.isInteger(n) || n < GOAL_MIN || n > GOAL_MAX) {
      setError(c.dialogHint);
      return;
    }
    setPending(true);
    const r = await setWeeklyGoal(n).catch(() => null);
    setPending(false);
    if (!r || !r.ok) {
      setError(c.error);
      return;
    }
    toast.success(c.saved);
    onClose();
    router.refresh();
  };
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent initialFocus="field">
        <form onSubmit={save} noValidate className="v2-form-stack">
          <DialogHeader closeLabel={c.cancel}>
            <DialogTitle>{c.dialogTitle}</DialogTitle>
            <DialogDescription>{c.counts}</DialogDescription>
          </DialogHeader>
          <Field label={c.dialogLabel} hint={c.dialogHint} id="game-goal" error={error ?? undefined}>
            <Input data-v2-autofocus inputMode="numeric" type="number" min={GOAL_MIN} max={GOAL_MAX} value={value} onChange={(e) => setValue(e.target.value)} />
          </Field>
          <DialogFooter>
            <Button type="button" variant="secondary" onClick={onClose}>
              {c.cancel}
            </Button>
            <Button type="submit" loading={pending}>
              {c.save}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function Missions({ game, locale, coach = true }: { game: GameData; locale: string; coach?: boolean }) {
  const c = gameCopy(locale).missions;
  const tip = c.chestTips[Number(game.today.slice(8, 10)) % c.chestTips.length]!;
  const done = Math.min(3, game.missions.done);
  const first = game.streak.days === 0 || game.fresh;
  // R2-M2: the coach line follows the state (missions done, streak), never "Bom começo!" on day 34.
  const line = done >= 3 ? c.coach.done : done === 2 ? c.coach.two : done === 1 ? (first ? c.coach.oneFirst : c.coach.one) : game.streak.days > 0 ? pluralGame(game.streak.days, c.coach.zeroStreak, locale) : c.coach.zero;
  return (
    <MissionCard
      items={game.missions.items.map((m) => ({
        key: m.kind,
        name: c.names[m.kind],
        done: m.done >= m.target,
        progress: fillGame(c.progress, { done: m.done, target: m.target }),
        href: m.href,
      }))}
      doneLabel={c.done}
      coach={coach ? { text: line, pose: game.missions.chest ? "celebrar" : game.streak.paused ? "dormir" : "lembrar" } : undefined}
      chest={{ open: game.missions.chest, label: c.chestLabel, text: game.missions.chest ? `${c.chestOpen} ${tip}` : c.chestClosed }}
    />
  );
}

/** A rejection logged in the last days: empathy first, then one concrete tip from the pattern. Never "falhaste". */
export function RejectionCard({ game, locale, applicationsHref }: { game: GameData; locale: string; applicationsHref: string }) {
  if (!game.rejection) return null;
  const c = gameCopy(locale).rejection;
  return (
    <div className="v2-game-note" data-tone="console">
      <Mascot pose="consolar" size="sm" />
      <div className="v2-game-note-text">
        <p className="v2-label">{c.title}</p>
        <p className="v2-body">{c.body}</p>
        <p className="v2-body">{c.tips[game.rejection.tip]}</p>
        <Button variant="link" size="sm" asChild className="v2-game-note-link">
          <Link href={applicationsHref}>{c.cta}</Link>
        </Button>
      </div>
    </div>
  );
}

/** R2-M2: the coach line at the top of Progresso, by state and streak length. */
export function coachLine(game: GameData, locale: string): { text: string; pose: "dormir" | "consolar" | "celebrar" | "chama" | "acenar" } {
  const c = gameCopy(locale).progress.coach;
  if (game.mood === "pause") return { text: c.pause, pose: "dormir" };
  if (game.mood === "console") return { text: c.console, pose: "consolar" };
  if (game.mood === "goal") return { text: c.goal, pose: "celebrar" };
  const d = game.streak.days;
  if (d <= 0) return { text: c.start, pose: "acenar" };
  const tier = d >= 30 ? c.month : d >= 7 ? c.week : c.habit;
  return { text: game.streak.todayDone ? tier : `${tier} ${c.pending}`, pose: "chama" };
}

/** "Estou de pausa": the sleeping mascot while paused, and the toggle. */
export function PauseControl({ game, locale, withNote = true }: { game: GameData; locale: string; withNote?: boolean }) {
  const c = gameCopy(locale).streak;
  const router = useRouter();
  const [pending, setPending] = React.useState(false);
  const paused = game.streak.paused;
  const toggle = async () => {
    setPending(true);
    const r = await setGamePause(!paused).catch(() => null);
    setPending(false);
    if (!r || !r.ok) {
      toast.error(r && !r.ok && r.error === "pause_limit" ? c.pauseLimit : gameCopy(locale).week.error);
      return;
    }
    toast.success(r.paused ? c.pausedToast : c.resumedToast);
    router.refresh();
  };
  return (
    <div className="v2-game-pause">
      {paused && withNote && (
        <div className="v2-game-note" data-tone="pause">
          <Mascot pose="dormir" size="sm" />
          <p className="v2-body v2-game-note-text">
            {c.pausedNote}
            {game.streak.pauseUntil ? ` ${fillGame(c.pauseUntil, { date: fmtDate(`${game.streak.pauseUntil}T12:00:00Z`, "list", locale, { timeZone: "UTC" }) })}` : ""}
          </p>
        </div>
      )}
      <Button variant="secondary" size="sm" loading={pending} onClick={toggle} disabledReason={!paused && game.streak.pauseLimited ? c.pauseLimit : undefined}>
        {paused ? c.resume : c.pause}
      </Button>
    </div>
  );
}

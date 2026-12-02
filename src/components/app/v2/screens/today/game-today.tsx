"use client";

import * as React from "react";
import Link from "next/link";
import { Section } from "@/components/app/v2/ui/section";
import { Button } from "@/components/app/v2/ui/button";
import { Mascot } from "@/components/app/v2/ui/mascot";
import { playChime } from "@/components/app/v2/hooks/game-sound";
import { fillGame } from "@/lib/app/copy-gamification";
import type { GameData } from "@/lib/app/gamification/service";
import { gameCopy, Missions, RejectionCard, WeekGoal } from "../progress/game-parts";
import { GameMilestone } from "../progress/game-milestones";
import { SummaryCard } from "../progress/phase2-parts";

const CHIME_KEY = "soji.v2.game.chime";

/**
 * Hoje › Missões de hoje (APP-554): the weekly ring (with the goal) beside today's 3 missions and the chest, the
 * consoling card after a rejection, and the sleeping mascot while paused. Milestones are claimed once after paint.
 * Only rendered while the game is on and not hidden; otherwise Hoje is exactly as before.
 */
export function GameToday({ game, locale, links }: { game: GameData; locale: string; links: { progress: string; applications: string; base: string } }) {
  const c = gameCopy(locale);
  // The chest chime plays once per day per browser (sounds are off unless the person turned them on).
  React.useEffect(() => {
    if (!game.missions.chest || !game.prefs.sound) return;
    try {
      if (window.localStorage.getItem(CHIME_KEY) === game.today) return;
      window.localStorage.setItem(CHIME_KEY, game.today);
    } catch {
      return;
    }
    playChime(true);
  }, [game.missions.chest, game.prefs.sound, game.today]);
  return (
    <>
    {game.summary && <SummaryCard summary={game.summary} locale={locale} progressHref={links.progress} />}
    <Section
      id="game"
      title={c.missions.title}
      meta={fillGame(c.missions.meta, { done: game.missions.done })}
      action={
        <Button variant="link" size="sm" asChild>
          <Link href={links.progress}>{c.bar.open}</Link>
        </Button>
      }
    >
      {game.streak.paused && (
        <div className="v2-game-note" data-tone="pause">
          <Mascot pose="dormir" size="sm" />
          <p className="v2-body v2-game-note-text">{c.streak.pausedNote}</p>
        </div>
      )}
      <div className="v2-game-today">
        <WeekGoal game={game} locale={locale} compact />
        <Missions game={game} locale={locale} />
      </div>
      <RejectionCard game={game} locale={locale} applicationsHref={links.applications} />
      <GameMilestone locale={locale} base={links.base} sound={game.prefs.sound} pending={game.pending} />
    </Section>
    </>
  );
}

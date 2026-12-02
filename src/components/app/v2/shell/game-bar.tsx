"use client";

import * as React from "react";
import Link from "next/link";
import type { GameBarData } from "@/lib/app/gamification/service";
import { StreakFlame, streakState } from "../ui/streak-flame";
import { fillGame, GAME_COPY, pluralGame } from "@/lib/app/copy-gamification";
import { appLocale } from "@/lib/app/copy";

/**
 * Top bar flame + XP (APP-554): one link to Progresso. The numbers come from the shell layout (computed once per
 * request with the page), so every action that revalidates the App refreshes them (M9). Only rendered while the game
 * is on and not hidden. The visible number and XP are part of the link's name; the rest is screen-reader text.
 */
export function GameBarChip({ locale, href, bar }: { locale: string; href: string; bar: GameBarData }) {
  const c = GAME_COPY[appLocale(locale)].bar;
  const state = streakState(bar.todayDone, bar.paused);
  const label = `${bar.streak ? pluralGame(bar.streak, c.streak, locale) : c.streakZero}, ${bar.paused ? c.paused : bar.todayDone ? c.todayDone : c.todayPending}${bar.freezes ? `, ${pluralGame(bar.freezes, c.frozen, locale)}` : ""}.`;
  return (
    <Link href={href} className="v2-gamebar" data-state={state}>
      <StreakFlame days={bar.streak} state={state} label={label} />
      <span className="v2-gamebar-xp num">{fillGame(c.xp, { xp: bar.xp, level: bar.level })}</span>
      <span className="sr-only">{c.open}</span>
    </Link>
  );
}

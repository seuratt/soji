"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { getGameBar, type GameBar } from "@/app/actions/app-gamification";
import { StreakFlame, streakState } from "../ui/streak-flame";
import { fillGame, GAME_COPY, pluralGame } from "@/lib/app/copy-gamification";
import { appLocale } from "@/lib/app/copy";

/**
 * Top bar flame + XP (APP-554): one link to Progresso. Loaded after paint and again after each navigation (no page waits
 * for it); nothing renders until the first answer, and the slot keeps its width so the bar does not jump. Only mounted
 * while the game is on and not hidden. The visible number and XP are part of the link's name; the rest is screen-reader text.
 */
export function GameBarChip({ locale, href }: { locale: string; href: string }) {
  const c = GAME_COPY[appLocale(locale)].bar;
  const pathname = usePathname();
  const [bar, setBar] = React.useState<GameBar | null>(null);
  React.useEffect(() => {
    let alive = true;
    getGameBar()
      .then((b) => alive && setBar(b))
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [pathname]);
  if (!bar) return <span className="v2-gamebar v2-gamebar--empty" aria-hidden="true" />;
  const state = streakState(bar.todayDone, bar.paused);
  const label = `${bar.streak ? pluralGame(bar.streak, c.streak) : c.streakZero}, ${bar.paused ? c.paused : bar.todayDone ? c.todayDone : c.todayPending}${bar.freezes ? `, ${pluralGame(bar.freezes, c.frozen)}` : ""}.`;
  return (
    <Link href={href} className="v2-gamebar" data-state={state}>
      <StreakFlame days={bar.streak} state={state} label={label} />
      <span className="v2-gamebar-xp num">{fillGame(c.xp, { xp: bar.xp, level: bar.level })}</span>
      <span className="sr-only">{c.open}</span>
    </Link>
  );
}

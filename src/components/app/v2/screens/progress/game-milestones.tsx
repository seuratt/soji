"use client";

import * as React from "react";
import { claimGameMilestones } from "@/app/actions/app-gamification";
import { playCelebration } from "@/components/app/v2/ui/celebrate";
import { playChime } from "@/components/app/v2/hooks/game-sound";
import { GAME_COPY } from "@/lib/app/copy-gamification";
import { appLocale } from "@/lib/app/copy";
import type { MilestoneKey } from "@/lib/app/gamification/engine";

/**
 * APP-554 · milestones (Hoje and Progresso): asks the server once after paint which milestone to celebrate now. The
 * server decides and remembers (`uiTips.celebrated`), so a milestone never plays twice; the client only plays the
 * existing Celebrate (confetti + toast with the tip; no confetti with "reduzir movimento") and the chime if sounds are on.
 */
export function useGameMilestones(locale: string, sound: boolean, onPlay?: (key: MilestoneKey) => void) {
  const asked = React.useRef(false);
  const cb = React.useRef(onPlay);
  React.useEffect(() => {
    cb.current = onPlay;
  }, [onPlay]);
  React.useEffect(() => {
    if (asked.current) return;
    asked.current = true;
    const c = GAME_COPY[appLocale(locale)];
    claimGameMilestones()
      .then((keys) => {
        for (const k of keys) {
          const m = c.milestone[k];
          playCelebration(`${m.title} ${m.tip}`);
          playChime(sound);
          cb.current?.(k);
        }
      })
      .catch(() => {});
  }, [locale, sound]);
}

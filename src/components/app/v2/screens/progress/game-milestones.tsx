"use client";

import * as React from "react";
import Link from "next/link";
import { ackGameMilestone, claimGameMilestone } from "@/app/actions/app-gamification";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/app/v2/ui/dialog";
import { Button } from "@/components/app/v2/ui/button";
import { Mascot } from "@/components/app/v2/ui/mascot";
import { playConfetti } from "@/components/app/v2/ui/celebrate";
import { playChime } from "@/components/app/v2/hooks/game-sound";
import { GAME_COPY } from "@/lib/app/copy-gamification";
import { appLocale } from "@/lib/app/copy";
import type { MilestoneKey } from "@/lib/app/gamification/engine";

/**
 * APP-554 · milestone moment (G2, M4): after paint, Hoje and Progresso ask the server for the next milestone in the
 * queue (one per visit; the server decides; it leaves the queue when the dialog is closed). It opens a v2 Dialog with the "celebrar" mascot, the title,
 * the tip, "Continuar" and one useful action; confetti only without "reduzir movimento", the chime only with sounds on.
 */
export function GameMilestone({ locale, base, sound, pending, onShown }: { locale: string; base: string; sound: boolean; pending: number; onShown?: (k: MilestoneKey) => void }) {
  const c = GAME_COPY[appLocale(locale)];
  const [key, setKey] = React.useState<MilestoneKey | null>(null);
  const asked = React.useRef(false);
  const cb = React.useRef(onShown);
  React.useEffect(() => {
    cb.current = onShown;
  }, [onShown]);
  React.useEffect(() => {
    if (asked.current || pending <= 0) return;
    asked.current = true;
    claimGameMilestone()
      .then((k) => {
        if (!k) return;
        setKey(k);
        playConfetti();
        playChime(sound);
        cb.current?.(k);
      })
      .catch(() => {});
  }, [pending, sound]);
  if (!key) return null;
  const m = c.milestone[key];
  // R2-M4: the milestone leaves the queue only when the dialog is closed or acknowledged.
  const close = () => {
    void ackGameMilestone(key).catch(() => {});
    setKey(null);
  };
  return (
    <Dialog open onOpenChange={(o) => !o && close()}>
      <DialogContent className="v2-milestone-dialog" aria-describedby="game-milestone-tip">
        <DialogHeader closeLabel={c.dialog.continue}>
          <DialogTitle>{m.title}</DialogTitle>
        </DialogHeader>
        <div className="v2-milestone-body">
          <Mascot pose="celebrar" size="lg" />
          <DialogDescription id="game-milestone-tip">{m.tip}</DialogDescription>
        </div>
        <DialogFooter>
          <Button variant="secondary" asChild>
            <Link href={`${base}${m.href}`} onClick={close}>
              {m.action}
            </Link>
          </Button>
          <Button data-v2-autofocus onClick={close}>
            {c.dialog.continue}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

"use client";

import * as React from "react";
import { Check, Circle } from "lucide-react";
import { Button } from "@/components/app/v2/ui/button";
import { MascotSay } from "@/components/app/v2/ui/mascot-say";
import { StatStrip } from "@/components/app/v2/ui/stat-strip";
import { Skeleton } from "@/components/app/v2/ui/skeleton";
import { playConfetti } from "@/components/app/v2/ui/celebrate";
import { fillAvi } from "@/lib/app/copy-avi";
import { comboTone } from "@/lib/app/avi/lesson";
import type { AviLessonCopy } from "@/lib/app/copy-avi-lesson";
import type { LessonResult } from "@/app/actions/app-avi-lesson";

/**
 * Avi fase 3 · the lesson's end (Duolingo 7637–7641, poll 15/12): Avi's line by the quality combo, three numbers (XP earned,
 * combo ×n, place on the path) and the combo list (done / next time, never "falhaste"), then "Continuar" to the 4 quick
 * questions. Confetti once, only for a full combo and only without reduced motion (playConfetti checks it).
 */
export function LessonCeremony({ t, result, onNext }: { t: AviLessonCopy["ceremony"]; result: LessonResult | null | undefined; onNext: () => void }) {
  const tone = result ? comboTone(result.combo.count) : "good";
  React.useEffect(() => {
    if (tone === "top" && result) playConfetti();
  }, [tone, result]);
  if (result === undefined) {
    return (
      <div className="v2-done-body" aria-busy="true">
        <Skeleton width="100%" height={88} radius={12} />
      </div>
    );
  }
  const place = result?.place;
  return (
    <div className="v2-done-body v2-lesson-end">
      <MascotSay pose={tone === "start" ? "lembrar" : "celebrar"} live>
        {t.say[tone]}
      </MascotSay>
      {result && (
        <>
          <StatStrip
            items={[
              // XP only when the game recorded it (switch on); otherwise the strip shows combo + place.
              ...(result.xp != null ? [{ label: t.xp, value: `+${result.xp}` }] : []),
              { label: t.combo, value: fillAvi(t.comboN, { n: result.combo.count }) },
              ...(place ? [{ label: t.place, value: place.kind === "first" ? fillAvi(t.placeFirst, { n: place.n }) : fillAvi(t.placeWeek, { done: place.done, goal: place.goal }) }] : []),
            ]}
          />
          <ul className="v2-lesson-combo">
            {result.combo.items.map((i) => (
              <li key={i.key} data-done={i.done ? "" : undefined}>
                {i.done ? <Check aria-hidden="true" /> : <Circle aria-hidden="true" />}
                <span>{t.items[i.key]}</span>
                <span className="v2-meta">{i.done ? t.itemDone : t.itemTodo}</span>
              </li>
            ))}
          </ul>
        </>
      )}
      <Button block onClick={onNext}>
        {t.next}
      </Button>
    </div>
  );
}

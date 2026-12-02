import * as React from "react";
import { cn } from "@/lib/utils";

/**
 * LevelMeter (APP-554): the visual level. "Nível 3" + XP total, a bar towards the next level and the text of what is
 * left ("Faltam 120 XP para o nível 4"). The bar is a `progressbar` whose value text is that same sentence.
 */
export function LevelMeter({ level, xp, progress, left, className }: { level: string; xp: string; progress: number; left: string; className?: string }) {
  const pct = Math.max(0, Math.min(100, Math.round(Number.isFinite(progress) ? progress : 0)));
  return (
    <div className={cn("v2-level", className)} data-slot="v2-level-meter">
      <div className="v2-level-head">
        <span className="v2-level-badge num">{level}</span>
        <span className="v2-meta num">{xp}</span>
      </div>
      <span className="v2-level-bar" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct} aria-valuetext={left} aria-label={level}>
        <i style={{ transform: `scaleX(${pct / 100})` }} />
      </span>
      <p className="v2-meta">{left}</p>
    </div>
  );
}

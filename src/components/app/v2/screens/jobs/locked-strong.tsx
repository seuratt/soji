import * as React from "react";
import Link from "next/link";
import { Sparkles } from "lucide-react";
import { Button } from "@/components/app/v2/ui/button";
import { MatchRingLocked } from "@/components/app/v2/ui/match-ring";

/**
 * Pedro 2026-12-14 · Free plan, "Para ti" and Hoje: the strong matches past the best 2, blurred. The server only sends how
 * many there are (`count`): titles, companies and places below are fixed placeholders, so nothing real can be uncovered.
 * One header says how many and leads to Pro; every blurred row leads there too.
 */
const FAKE: { title: string; meta: string }[] = [
  { title: "Senior Operations Specialist", meta: "Remote · 3 days ago" },
  { title: "Product Marketing Manager", meta: "Europe · 1 day ago" },
  { title: "Customer Success Lead", meta: "Remote · 5 days ago" },
  { title: "Data Analyst II", meta: "Hybrid · 2 days ago" },
  { title: "Project Coordinator", meta: "Remote · 4 days ago" },
];
export const LOCKED_ROWS_SHOWN = 3;

export function LockedStrong({ count, href, copy, rows = LOCKED_ROWS_SHOWN }: { count: number; href: string; rows?: number; copy: { lockedStrong: string; lockedStrongOne: string; lockedStrongCta: string; lockedRowLabel: string } }) {
  if (count <= 0) return null;
  const head = count === 1 ? copy.lockedStrongOne : copy.lockedStrong.replace("{n}", String(count));
  return (
    <div className="v2-locked-strong" data-testid="locked-strong">
      <div className="v2-locked-strong-head">
        <p className="v2-label">{head}</p>
        <Button size="sm" asChild>
          <Link href={href}>
            <Sparkles aria-hidden /> {copy.lockedStrongCta}
          </Link>
        </Button>
      </div>
      {FAKE.slice(0, Math.min(count, rows)).map((f) => (
        <Link key={f.title} href={href} className="v2-locked-row" aria-label={copy.lockedRowLabel}>
          <span className="v2-locked-row-text" aria-hidden>
            <span className="v2-locked-row-title">{f.title}</span>
            <span className="v2-meta">{f.meta}</span>
          </span>
          <MatchRingLocked label={copy.lockedRowLabel} />
        </Link>
      ))}
    </div>
  );
}

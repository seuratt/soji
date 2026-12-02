import * as React from "react";
import { cn } from "@/lib/utils";
import { Mascot, type MascotPose } from "./mascot";

/**
 * LeagueTable (APP-554 phase 2): one anonymous weekly league as a real table (caption, column headers), read in order by
 * screen readers. Each row: place, the mascot avatar (decorative), the generated pseudonym and the quality XP. The
 * person's own row is marked in text ("Tu") and with a stronger surface, never by colour alone. Paused members show
 * "Em pausa" instead of a place.
 */
export type LeagueTableRow = { key: string; place: string; pseudonym: string; avatar: MascotPose; xp: string; me: boolean; paused: boolean };

export function LeagueTable({
  rows,
  caption,
  cols,
  meLabel,
  pausedLabel,
  className,
}: {
  rows: LeagueTableRow[];
  caption: string;
  cols: { rank: string; who: string; xp: string };
  meLabel: string;
  pausedLabel: string;
  className?: string;
}) {
  return (
    <div className={cn("v2-league", className)} data-slot="v2-league-table">
      <table className="v2-league-table">
        <caption className="sr-only">{caption}</caption>
        <thead>
          <tr>
            <th scope="col" className="v2-caption">{cols.rank}</th>
            <th scope="col" className="v2-caption">{cols.who}</th>
            <th scope="col" className="v2-caption v2-league-num">{cols.xp}</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.key} data-me={r.me ? "" : undefined} aria-current={r.me ? "true" : undefined}>
              <td className="v2-label num">{r.paused ? pausedLabel : r.place}</td>
              <th scope="row" className="v2-league-who">
                <Mascot pose={r.avatar} size="sm" />
                <span className="v2-body">{r.pseudonym}</span>
                {r.me && <span className="v2-league-me v2-label">{meLabel}</span>}
              </th>
              <td className="v2-body num v2-league-num">{r.xp}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

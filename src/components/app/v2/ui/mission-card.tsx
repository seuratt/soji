"use client";

import * as React from "react";
import { Circle, CircleCheck } from "lucide-react";
import { List } from "./list";
import { Row, RowIcon } from "./row";
import { Mascot, type MascotPose } from "./mascot";
import { cn } from "@/lib/utils";

/**
 * MissionCard (APP-554): today's 3 missions as rows (each one opens the place where it is done) and the chest under
 * them. A done mission shows a check and "Feita" (as meta, so nothing sits at the right edge under the + button on
 * phones, G10); one in progress shows "1 de 3". `coach` adds the mascot with a coach line (G1). The chest is the mascot's chest
 * picture with one line of text; it gets a short pop when it opens (none with "reduzir movimento"). Progress is text,
 * never only the icon or colour.
 */
export type MissionItem = { key: string; name: string; done: boolean; progress: string; href: string };

export function MissionCard({
  items,
  doneLabel,
  chest,
  coach,
  className,
}: {
  items: MissionItem[];
  doneLabel: string;
  chest: { open: boolean; text: string; label: string };
  /** G1: the mascot at 88 px with one short coach line above the missions. */
  coach?: { text: string; pose: MascotPose };
  className?: string;
}) {
  return (
    <div className={cn("v2-missions", className)} data-slot="v2-mission-card">
      {coach && (
        <div className="v2-coach">
          <Mascot pose={coach.pose} size="coach" />
          <p className="v2-body v2-coach-text">{coach.text}</p>
        </div>
      )}
      <List>
        {items.map((m) => (
          <Row
            key={m.key}
            leading={<RowIcon icon={m.done ? <CircleCheck /> : <Circle />} tone={m.done ? "ok" : "neutral"} />}
            title={m.name}
            meta={m.done ? doneLabel : m.progress}
            href={m.href}
            chevron={!m.done}
            className={m.done ? "v2-mission--done" : undefined}
          />
        ))}
      </List>
      <div className="v2-chest" data-open={chest.open ? "" : undefined} role="status">
        <Mascot pose="bau" size="sm" className="v2-chest-art" />
        <p className="v2-body v2-chest-text">
          <span className="sr-only">{chest.label}: </span>
          {chest.text}
        </p>
      </div>
    </div>
  );
}

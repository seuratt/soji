"use client";

import * as React from "react";
import Link from "next/link";
import { Check, Gift, Lock, PackageOpen, Star } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * Avi fase 2 · the path ("O Caminho", docs/AVI_FASE2_CAMINHO.md): units of round steps in a gentle zigzag, with chests between
 * them. Presentational: the screen gives the words, the links and the chest handler. Every state has its own shape AND words
 * (done = check, current = star + "Começar" bubble, to do = plain dot; chest closed/ready/opened), never colour alone.
 * Only reached steps are links; steps ahead are plain text (G3: not padlocks, just not yet).
 */

export type TrailNode = { type: "node"; key: string; label: string; state: "done" | "current" | "todo"; stateLabel: string; href?: string };
export type TrailChest = { type: "chest"; key: string; label: string; state: "locked" | "ready" | "opened" | "old"; stateLabel: string; hint?: string };
export type TrailItem = TrailNode | TrailChest;
export type TrailUnit = {
  key: string;
  eyebrow: string;
  name: string;
  body: string;
  state: "done" | "current" | "todo";
  items: TrailItem[];
  /** Only the header (a finished unit, or one far ahead): keeps the path short. `summary` replaces the steps ("Feito"). */
  collapsed?: boolean;
  summary?: string;
};

/** Pure (exported for tests): the zigzag offset of the i-th step, in steps of the track (−2…2). */
export function trailOffset(i: number): number {
  return [0, 1, 2, 1, 0, -1, -2, -1][((i % 8) + 8) % 8];
}

export function PathTrail({
  units,
  startLabel,
  onOpenChest,
  busyChest,
  label,
  className,
}: {
  units: TrailUnit[];
  startLabel: string;
  onOpenChest?: (key: string) => void;
  busyChest?: string | null;
  label: string;
  className?: string;
}) {
  return (
    <ol className={cn("v2-trail", className)} aria-label={label}>
      {units.map((u) => (
        <li key={u.key} className="v2-trail-unit" data-state={u.state}>
          <div className="v2-trail-head">
            <p className="v2-trail-eyebrow">{u.eyebrow}</p>
            <h3 className="v2-trail-name">{u.name}</h3>
            <p className="v2-trail-body">{u.body}</p>
            {u.collapsed && u.summary ? (
              <p className="v2-trail-summary">
                {u.state === "done" ? <Check aria-hidden="true" /> : null}
                {u.summary}
              </p>
            ) : null}
          </div>
          {u.collapsed ? null : (
          <ol className="v2-trail-steps">
            {u.items.map((it, i) => {
              const x = trailOffset(i);
              return (
                <li
                  key={it.key}
                  className="v2-trail-item"
                  data-side={x > 0 ? "left" : "right"}
                  style={{ "--v2-trail-x": x } as React.CSSProperties}
                  {...(it.type === "node" && it.state === "current" ? { "aria-current": "step" as const } : {})}
                >
                  {it.type === "node" ? <Step node={it} startLabel={startLabel} /> : <Chest chest={it} onOpen={onOpenChest} busy={busyChest === it.key} />}
                </li>
              );
            })}
          </ol>
          )}
        </li>
      ))}
    </ol>
  );
}

function Step({ node, startLabel }: { node: TrailNode; startLabel: string }) {
  const icon = node.state === "done" ? <Check aria-hidden="true" /> : node.state === "current" ? <Star aria-hidden="true" /> : <span className="v2-trail-dot" aria-hidden="true" />;
  const text = (
    <span className="v2-trail-label">
      {node.label}
      <span className="v2-sr-only">, {node.stateLabel}</span>
    </span>
  );
  const body = (
    <>
      {node.state === "current" && (
        <span className="v2-trail-bubble" aria-hidden="true">
          {startLabel}
        </span>
      )}
      <span className="v2-trail-node" data-state={node.state}>
        {icon}
      </span>
      {text}
    </>
  );
  return node.href && node.state !== "todo" ? (
    <Link href={node.href} className="v2-trail-hit" data-state={node.state}>
      {body}
    </Link>
  ) : (
    <span className="v2-trail-hit" data-state={node.state}>
      {body}
    </span>
  );
}

function Chest({ chest, onOpen, busy }: { chest: TrailChest; onOpen?: (key: string) => void; busy: boolean }) {
  const icon = chest.state === "ready" ? <Gift aria-hidden="true" /> : chest.state === "locked" ? <Lock aria-hidden="true" /> : <PackageOpen aria-hidden="true" />;
  const inner = (
    <>
      <span className="v2-trail-node v2-trail-chest" data-state={chest.state}>
        {icon}
      </span>
      <span className="v2-trail-label">
        {chest.state === "ready" ? chest.label : chest.stateLabel}
        {chest.hint ? <span className="v2-trail-hint">{chest.hint}</span> : null}
      </span>
    </>
  );
  return chest.state === "ready" && onOpen ? (
    <button type="button" className="v2-trail-hit" data-state="ready" onClick={() => onOpen(chest.key)} disabled={busy} aria-busy={busy || undefined}>
      {inner}
    </button>
  ) : (
    <span className="v2-trail-hit" data-state={chest.state}>
      {inner}
    </span>
  );
}

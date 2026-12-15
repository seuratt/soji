"use client";

import * as React from "react";
import { Plane } from "lucide-react";
import { cn } from "@/lib/utils";

/** Pure (exported for tests): share of the track the handle covers, 0–1, from the pointer travel. */
export function igniteShare(dx: number, track: number, handle: number): number {
  const room = Math.max(1, track - handle);
  return Math.min(1, Math.max(0, dx / room));
}
/** The slide counts once the handle crosses this share of the track. */
export const IGNITE_AT = 0.85;

/**
 * Ignite (Avi fase 1, 2026-12-15): "Arrasta para descolar" — the Duolingo "swipe to light your streak" ritual. A track with
 * a plane handle; dragging it past 85 % fires `onIgnite` once. Accessible without dragging: the handle is a real button
 * (Enter / Space / click fire it too) labelled with `label`; the track text says the same thing. Under reduced motion the
 * handle jumps instead of sliding back. 56 px high, so it passes the 44 px touch rule.
 */
export function Ignite({ label, doneLabel, done, onIgnite, className }: { label: string; doneLabel: string; done: boolean; onIgnite: () => void; className?: string }) {
  const track = React.useRef<HTMLDivElement>(null);
  const handle = React.useRef<HTMLButtonElement>(null);
  const start = React.useRef<number | null>(null);
  const moved = React.useRef(false);
  const [share, setShare] = React.useState(0);
  const fire = React.useCallback(() => {
    if (done) return;
    setShare(1);
    onIgnite();
  }, [done, onIgnite]);

  const onDown = (e: React.PointerEvent) => {
    if (done) return;
    start.current = e.clientX;
    moved.current = false;
    (e.target as Element).setPointerCapture?.(e.pointerId);
  };
  const onMove = (e: React.PointerEvent) => {
    if (start.current == null || !track.current || !handle.current) return;
    const dx = e.clientX - start.current;
    if (Math.abs(dx) > 4) moved.current = true;
    setShare(igniteShare(dx, track.current.clientWidth, handle.current.offsetWidth));
  };
  const onUp = () => {
    if (start.current == null) return;
    start.current = null;
    if (share >= IGNITE_AT) fire();
    else setShare(0);
  };

  return (
    <div ref={track} className={cn("v2-ignite", className)} data-done={done ? "" : undefined} data-slot="v2-ignite" style={{ "--v2-ignite-share": done ? 1 : share } as React.CSSProperties}>
      <span className="v2-ignite-fill" aria-hidden="true" />
      <span className="v2-ignite-text" aria-hidden="true">
        {done ? doneLabel : label}
      </span>
      <button
        ref={handle}
        type="button"
        className="v2-ignite-handle"
        aria-label={done ? doneLabel : label}
        aria-pressed={done}
        onPointerDown={onDown}
        onPointerMove={onMove}
        onPointerUp={onUp}
        onPointerCancel={() => ((start.current = null), setShare(0))}
        onClick={() => {
          // A drag ends in a click too: only a plain click (keyboard or tap without travel) fires here.
          if (!moved.current) fire();
          moved.current = false;
        }}
      >
        <Plane aria-hidden="true" />
      </button>
    </div>
  );
}

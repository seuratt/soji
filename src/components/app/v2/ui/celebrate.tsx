"use client";

import * as React from "react";
import { createPortal } from "react-dom";
import { Award, PartyPopper } from "lucide-react";
import { CONFETTI_REMOVE_MS, CONFETTI_SMALL_PIECES, confettiPieces, type CelebrationStyle } from "@/lib/app/celebrations";
import { toast } from "./toast";

/**
 * Celebrate (APP-535, PLANO §4.6): a short CSS-only confetti burst (36 pieces, `--v2-dur-celebrate` 1.1 s, colours from
 * the v2 tokens) plus a toast with a party-popper icon. Decorative only: `aria-hidden`, `pointer-events: none`, never
 * takes focus, sits above the page but below toasts (`--v2-z-celebrate`), and leaves the DOM after 1.3 s. With
 * "reduce motion" there is no confetti, only the toast (which the toaster announces once).
 *
 * `playCelebration(message)` is the only entry point (screens call the app-level `celebrate()` that asks the server
 * first; the kit calls this directly for "Testar celebração").
 */
const EVENT = "v2:celebrate";
type Detail = { seed: number; small?: boolean };

/** APP-554 G2: the confetti burst only (the milestone dialog says the message). Nothing with "reduzir movimento". */
export function playConfetti() {
  const reduce = typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
  if (!reduce && typeof window !== "undefined") window.dispatchEvent(new CustomEvent<Detail>(EVENT, { detail: { seed: Date.now() & 0xffff } }));
}

/**
 * Motion M15 (Pedro 05/12): `style` "confetti" (default) or "small" (14 pieces) play a burst + toast; "badge" plays no
 * confetti, only the toast with an award icon (the screen shows its own badge).
 */
export function playCelebration(message: string, style: CelebrationStyle = "confetti") {
  const reduce = typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
  if (!reduce && style !== "badge" && typeof window !== "undefined")
    window.dispatchEvent(new CustomEvent<Detail>(EVENT, { detail: { seed: Date.now() & 0xffff, small: style === "small" } }));
  toast.success(message, { icon: style === "badge" ? <Award aria-hidden="true" /> : <PartyPopper aria-hidden="true" /> });
}

/** Mounted once by the shell (and the kit). Renders the confetti overlay when a celebration plays. */
export function CelebrationLayer() {
  const [bursts, setBursts] = React.useState<{ id: number; seed: number; small: boolean }[]>([]);
  const seq = React.useRef(0);
  React.useEffect(() => {
    const on = (e: Event) => {
      const id = ++seq.current;
      const seed = (e as CustomEvent<Detail>).detail?.seed ?? id;
      const small = !!(e as CustomEvent<Detail>).detail?.small;
      setBursts((b) => [...b, { id, seed, small }]);
      window.setTimeout(() => setBursts((b) => b.filter((x) => x.id !== id)), CONFETTI_REMOVE_MS);
    };
    window.addEventListener(EVENT, on);
    return () => window.removeEventListener(EVENT, on);
  }, []);
  if (!bursts.length || typeof document === "undefined") return null;
  return createPortal(
    <>
      {bursts.map((b) => (
        <div key={b.id} className="v2-confetti" aria-hidden="true" data-testid="v2-confetti">
          {confettiPieces(b.seed).slice(0, b.small ? CONFETTI_SMALL_PIECES : undefined).map((p, i) => (
            <span
              key={i}
              className={`v2-confetti-piece v2-confetti-piece--${p.tone}`}
              style={{ "--x": `${p.x}%`, "--d": `${p.delay}ms`, "--r": `${p.rot}deg`, "--dx": `${p.drift}px` } as React.CSSProperties}
            />
          ))}
        </div>
      ))}
    </>,
    document.body,
  );
}

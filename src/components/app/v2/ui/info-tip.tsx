"use client";

import * as React from "react";
import { Info } from "lucide-react";
import { Popover as PopoverPrimitive } from "radix-ui";
import { cn } from "@/lib/utils";
import { INFO_TIP_CLOSED, infoTipOpen, infoTipReducer } from "./info-tip-state";

/**
 * InfoTip v2 (04/12): the ⓘ after a field's label that explains what the field really asks for.
 * - A real `<button>` (16 px icon, fg-3 → fg-2 on hover) named "O que é: Custos mensais" (`label`), with
 *   `aria-expanded` / `aria-controls`. Its description (`aria-describedby`) is an always-present `sr-only` copy of the
 *   text, so a screen reader reads the help as soon as it reaches the button — open or not. The visible bubble is the
 *   same text, `role="tooltip"`, hidden from assistive tech to avoid reading it twice.
 * - Opens on mouse hover or keyboard focus; a click or tap pins it open (also a click while hover-open: it stays open
 *   after the mouse leaves); a second click / tap, Enter / Space while focus-open, Esc or a press outside closes it (`infoTipReducer`). Never takes focus, never closes the dialog it sits in (Radix layers: Esc closes the
 *   top layer only).
 * - Lives outside the `<label>` (Field's `info` slot), so a click on it never focuses the input and its name is not
 *   added to the input's name.
 * - Bubble: inverse pair of the toast/Tip, ≤ 280 px and never wider than the screen minus 24 px, kept 12 px inside the
 *   viewport (prefers above, flips/slides as needed: fits a 320 px phone).
 * - Hoverable (WCAG 1.4.13): the mouse can move from the button onto the bubble (e.g. with a screen magnifier) without it
 *   closing; leaving either waits `HOVER_CLOSE_MS` so the 6 px gap between them can be crossed.
 */
const HOVER_CLOSE_MS = 120;

export type InfoTipProps = {
  /** Accessible name of the button, e.g. "O que é: Custos mensais". */
  label: string;
  /** The help, 1–3 short sentences with an example. */
  text: string;
  side?: "top" | "bottom";
  className?: string;
};

export function InfoTip({ label, text, side = "top", className }: InfoTipProps) {
  const id = React.useId();
  const descId = `${id}-d`;
  const bubbleId = `${id}-b`;
  const [state, send] = React.useReducer(infoTipReducer, INFO_TIP_CLOSED);
  const open = infoTipOpen(state);
  const btnRef = React.useRef<HTMLButtonElement | null>(null);
  const fromButton = (t: EventTarget | null) => t instanceof Node && !!btnRef.current?.contains(t);
  const hoverTimer = React.useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  React.useEffect(() => () => clearTimeout(hoverTimer.current), []);
  const hoverIn = (e: React.PointerEvent) => {
    if (e.pointerType !== "mouse") return;
    clearTimeout(hoverTimer.current);
    send("hoverIn");
  };
  const hoverOut = (e: React.PointerEvent) => {
    if (e.pointerType !== "mouse") return;
    clearTimeout(hoverTimer.current);
    hoverTimer.current = setTimeout(() => send("hoverOut"), HOVER_CLOSE_MS);
  };
  return (
    <PopoverPrimitive.Root open={open} onOpenChange={(o) => !o && send("dismiss")} modal={false}>
      <PopoverPrimitive.Anchor asChild>
        <button
          ref={btnRef}
          type="button"
          className={cn("v2-infotip-btn", className)}
          aria-label={label}
          aria-describedby={descId}
          aria-expanded={open}
          aria-controls={open ? bubbleId : undefined}
          data-state={open ? "open" : "closed"}
          onPointerEnter={hoverIn}
          onPointerLeave={hoverOut}
          onFocus={(e) => {
            // Only keyboard focus opens it; a tap or click focuses the button too, and the click toggles.
            let keyboard = true;
            try {
              keyboard = e.currentTarget.matches(":focus-visible");
            } catch {
              /* old engines: treat as keyboard */
            }
            if (keyboard) send("focusIn");
          }}
          onBlur={() => send("focusOut")}
          onClick={(e) => {
            e.preventDefault();
            e.stopPropagation();
            send("toggle");
          }}
        >
          <Info aria-hidden="true" />
          <span id={descId} className="sr-only">
            {text}
          </span>
        </button>
      </PopoverPrimitive.Anchor>
      <PopoverPrimitive.Portal>
        <PopoverPrimitive.Content
          id={bubbleId}
          role="tooltip"
          aria-hidden="true"
          side={side}
          align="center"
          sideOffset={6}
          collisionPadding={12}
          onOpenAutoFocus={(e) => e.preventDefault()}
          onCloseAutoFocus={(e) => e.preventDefault()}
          // The button is the anchor, not a Radix trigger: a press on it is not "outside" (its click toggles).
          onPointerDownOutside={(e) => fromButton(e.target) && e.preventDefault()}
          onFocusOutside={(e) => fromButton(e.target) && e.preventDefault()}
          onPointerEnter={hoverIn}
          onPointerLeave={hoverOut}
          className="v2-infotip"
          data-infotip=""
        >
          {text}
          <PopoverPrimitive.Arrow className="v2-infotip-arrow" width={12} height={6} />
        </PopoverPrimitive.Content>
      </PopoverPrimitive.Portal>
    </PopoverPrimitive.Root>
  );
}

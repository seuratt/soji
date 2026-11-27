"use client";

import * as React from "react";
import { Popover as PopoverPrimitive } from "radix-ui";
import { cn } from "@/lib/utils";
import { TIP_AVOID_SELECTOR, TIP_HEADING_SELECTOR, pickTipPlacement, type Box, type Obstacle, type Placement } from "./tip-placement";

/**
 * Tip v2 (APP-536): a small inverse popover pointing at one control, shown once to teach it.
 * - Non-modal `role="dialog"` that never takes focus (the page keeps working); the text is announced politely by the
 *   TipsProvider (`onShow`).
 * - Closes with "Percebi", Esc, a click on the target or anywhere outside — every close counts as seen.
 * - Placed beside the target, never on top of it nor on another control (QA I2): `side` is the preference; once open
 *   the tip measures itself and picks the first side / slide that covers no other focusable element and no page
 *   heading (`pickTipPlacement`). Hidden for that first frame so it never jumps.
 * - Only the "Percebi" button takes pointer events: a click on a control under the tip text goes through to it (and the
 *   outside pointerdown closes the tip). 280 px wide, ≤ 12 words of text.
 * Use with `useTip(id, …)` (hooks/tips.tsx), which decides when it opens (once per account, one per visit).
 */
export type TipProps = {
  open: boolean;
  onClose: () => void;
  /** Called when the tip opens, with its text (for the polite announcement). */
  onShow?: (text: string) => void;
  text: string;
  closeLabel: string;
  side?: "top" | "right" | "bottom" | "left";
  align?: "start" | "center" | "end";
  className?: string;
  /** The target: one element (it becomes the anchor). */
  children: React.ReactElement;
};

export function Tip({ open, onClose, onShow, text, closeLabel, side = "bottom", align = "start", className, children }: TipProps) {
  const id = React.useId();
  const shown = React.useRef(false);
  React.useEffect(() => {
    if (open && !shown.current) {
      shown.current = true;
      onShow?.(text);
    }
    if (!open) shown.current = false;
  }, [open, onShow, text]);
  const anchorRef = React.useRef<HTMLElement | null>(null);
  const contentRef = React.useRef<HTMLDivElement | null>(null);
  const [placement, setPlacement] = React.useState<Placement | null>(null);
  React.useEffect(() => {
    if (!open) {
      // Reset after close (async, so the next open measures again from the preferred side).
      const r = requestAnimationFrame(() => setPlacement(null));
      return () => cancelAnimationFrame(r);
    }
    let raf = 0;
    const measure = () => {
      const a = anchorRef.current;
      const c = contentRef.current;
      if (!a || !c) {
        raf = requestAnimationFrame(measure);
        return;
      }
      const r = a.getBoundingClientRect();
      const anchor: Box = { x: r.left, y: r.top, w: r.width, h: r.height };
      const avoid: Obstacle[] = [];
      for (const el of Array.from(document.querySelectorAll<HTMLElement>(TIP_AVOID_SELECTOR))) {
        if (a.contains(el) || el.contains(a) || c.contains(el)) continue;
        const b = el.getBoundingClientRect();
        if (b.width === 0 || b.height === 0) continue;
        avoid.push({ x: b.left, y: b.top, w: b.width, h: b.height, weight: el.matches(TIP_HEADING_SELECTOR) ? 1 : 10 });
      }
      setPlacement(pickTipPlacement(anchor, { w: c.offsetWidth, h: c.offsetHeight }, avoid, { w: window.innerWidth, h: window.innerHeight }, side));
    };
    raf = requestAnimationFrame(measure);
    return () => cancelAnimationFrame(raf);
  }, [open, side]);
  return (
    <PopoverPrimitive.Root open={open} onOpenChange={(o) => !o && onClose()} modal={false}>
      <PopoverPrimitive.Anchor asChild ref={anchorRef as unknown as React.Ref<HTMLDivElement>}>{children}</PopoverPrimitive.Anchor>
      <PopoverPrimitive.Portal>
        <PopoverPrimitive.Content
          ref={contentRef}
          side={placement?.side ?? side}
          align={placement ? "start" : align}
          alignOffset={placement?.alignOffset ?? 0}
          avoidCollisions={!placement}
          sideOffset={10}
          collisionPadding={12}
          data-placed={placement ? "" : undefined}
          style={placement ? undefined : { visibility: "hidden" }}
          aria-labelledby={id}
          onOpenAutoFocus={(e) => e.preventDefault()}
          onCloseAutoFocus={(e) => e.preventDefault()}
          className={cn("v2-tip", className)}
          data-tip=""
        >
          <p id={id} className="v2-tip-text">
            {text}
          </p>
          <button type="button" className="v2-tip-ok" onClick={onClose}>
            {closeLabel}
          </button>
          <PopoverPrimitive.Arrow className="v2-tip-arrow" width={14} height={7} />
        </PopoverPrimitive.Content>
      </PopoverPrimitive.Portal>
    </PopoverPrimitive.Root>
  );
}

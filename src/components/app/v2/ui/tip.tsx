"use client";

import * as React from "react";
import { Popover as PopoverPrimitive } from "radix-ui";
import { cn } from "@/lib/utils";

/**
 * Tip v2 (APP-536): a small inverse popover pointing at one control, shown once to teach it.
 * - Non-modal `role="dialog"` that never takes focus (the page keeps working); the text is announced politely by the
 *   TipsProvider (`onShow`).
 * - Closes with "Percebi", Esc, a click on the target or anywhere outside — every close counts as seen.
 * - Placed beside the target (`side`), never on top of it; 280 px wide, ≤ 12 words of text.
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
  return (
    <PopoverPrimitive.Root open={open} onOpenChange={(o) => !o && onClose()} modal={false}>
      <PopoverPrimitive.Anchor asChild>{children}</PopoverPrimitive.Anchor>
      <PopoverPrimitive.Portal>
        <PopoverPrimitive.Content
          side={side}
          align={align}
          sideOffset={10}
          collisionPadding={12}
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

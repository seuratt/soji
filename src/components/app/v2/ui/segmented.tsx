"use client";

import * as React from "react";
import { ToggleGroup } from "radix-ui";
import { cn } from "@/lib/utils";
import { useSlidingIndicator } from "./sliding-indicator";

/**
 * Segmented v2 (PLANO_REDESIGN_UX_UI.md §4.5/§4.6, APP-506): one choice among a few views ("Para ti · Todas · Guardadas").
 *
 * Built on Radix ToggleGroup type="single", which renders a radio group (`role="radiogroup"`, items `role="radio"` with
 * `aria-checked`), roving focus with the arrow keys, Home/End. A tab list would announce panels that do not exist (the
 * segmented filters one list), so radio semantics are the honest ones (DECISIONS 26/11). Clicking the selected item never
 * empties the choice.
 *
 * The selected background is one absolutely positioned indicator that slides with `transform` (position) and `width`
 * (size) in `--v2-dur-base`; width on an absolute element never reflows the items, and scaleX would distort its radius and
 * shadow. No transition on the first paint; a ResizeObserver keeps it on the item. Before hydration the selected item paints
 * its own background, so the server HTML already shows the choice.
 *
 * Narrow screens: `block` shares the width equally and the items lose padding before anything scrolls. When the items still
 * do not fit, the track scrolls inside itself, fades only on the side that has more content, and keeps the selected item
 * in view (on mount and on every change).
 */
export type SegmentedOption<T extends string = string> = {
  value: T;
  label: React.ReactNode;
  icon?: React.ReactNode;
  disabled?: boolean;
};

export type SegmentedProps<T extends string = string> = {
  options: SegmentedOption<T>[];
  value: T;
  onChange: (value: T) => void;
  ariaLabel: string;
  /** Stretch the items to the full width (e.g. the type picker in Registar). */
  block?: boolean;
  size?: "md" | "sm";
  className?: string;
  id?: string;
};

export function Segmented<T extends string = string>({ options, value, onChange, ariaLabel, block, size = "md", className, id }: SegmentedProps<T>) {
  const scrollRef = React.useRef<HTMLDivElement>(null);
  const { ready, style, fade } = useSlidingIndicator(scrollRef, value, '[data-slot="v2-seg-item"][data-state="on"]');

  return (
    <div className={cn("v2-seg", size === "sm" && "v2-seg--sm", block && "v2-seg--block", className)} data-slot="v2-segmented">
      <ToggleGroup.Root
        ref={scrollRef}
        id={id}
        type="single"
        value={value}
        onValueChange={(v) => {
          if (v) onChange(v as T);
        }}
        aria-label={ariaLabel}
        className="v2-seg-scroll"
        data-ready={ready ? "" : undefined}
        data-fade={fade}
      >
        <span className="v2-seg-ind" aria-hidden="true" style={style} />
        {options.map((o) => (
          <ToggleGroup.Item key={o.value} value={o.value} disabled={o.disabled} className="v2-seg-item" data-slot="v2-seg-item">
            {o.icon}
            <span>{o.label}</span>
          </ToggleGroup.Item>
        ))}
      </ToggleGroup.Root>
    </div>
  );
}

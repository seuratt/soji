"use client";

import * as React from "react";
import { ToggleGroup } from "radix-ui";
import { cn } from "@/lib/utils";
import { useSlidingIndicator } from "./sliding-indicator";

/**
 * Segmented v2 (PLANO_REDESIGN_UX_UI.md §4.5/§4.6, APP-506): one choice among a few views ("Para ti · Todas · Guardadas").
 *
 * Built on Radix ToggleGroup type="single": a group of radio items (`role="radio"`, `aria-checked`), roving focus with the
 * arrow keys, Home/End. A tab list would announce panels that do not exist (the segmented filters one list), so the
 * radio-group semantics are the honest ones. Clicking the selected item never empties the choice.
 *
 * The selected background is one absolutely positioned indicator that slides with `transform` (position) and `width`
 * (size) in `--v2-dur-base`. Width on an absolute element never reflows the items. No transition on the first paint;
 * a ResizeObserver keeps it on the item when labels or the container change size. Before hydration the selected item
 * paints its own background, so the server HTML already shows the choice.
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
  const rootRef = React.useRef<HTMLDivElement>(null);
  const { ready, style } = useSlidingIndicator(rootRef, value, '[data-slot="v2-seg-item"][data-state="on"]');

  return (
    <ToggleGroup.Root
      ref={rootRef}
      id={id}
      type="single"
      value={value}
      onValueChange={(v) => {
        if (v) onChange(v as T);
      }}
      aria-label={ariaLabel}
      className={cn("v2-seg", size === "sm" && "v2-seg--sm", block && "v2-seg--block", className)}
      data-slot="v2-segmented"
      data-ready={ready ? "" : undefined}
    >
      <span className="v2-seg-ind" aria-hidden="true" style={style} />
      {options.map((o) => (
        <ToggleGroup.Item key={o.value} value={o.value} disabled={o.disabled} className="v2-seg-item" data-slot="v2-seg-item">
          {o.icon}
          <span>{o.label}</span>
        </ToggleGroup.Item>
      ))}
    </ToggleGroup.Root>
  );
}

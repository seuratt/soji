"use client";

import * as React from "react";
import { Check } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * ChoiceList v2 (APP-533): a short list of answers as full-width selectable rows (56 px), for flows that ask one question
 * per screen (onboarding). Not for filters (Segmented) nor for long lists (Select / Combobox).
 *
 * - `type="multi"`: `role="group"` of `role="checkbox"` rows; Space/Enter toggles; Tab moves between rows.
 *   With `max`, the rows that cannot be added stay focusable with `aria-disabled="true"` and point at the VISIBLE reason
 *   (`maxReason`, shown under the list only while the limit is reached), never a silent grey row.
 * - `type="single"`: `role="radiogroup"` of `role="radio"` rows; one Tab stop (roving tabindex), the arrow keys move and
 *   select, Home/End jump; clicking the selected row keeps it.
 * - `density="compact"` (APP-546): two columns of 44 px rows for longer lists of short labels (sectors); one column
 *   below 360 px of app width.
 * - Selected: brand border + brand-soft background + a check box/radio dot on the left. Hover and pressed follow the
 *   library layers (`--v2-layer-hover` / `--v2-layer-press`). Motion only through tokens.
 */
export type ChoiceOption = {
  value: string;
  label: React.ReactNode;
  description?: React.ReactNode;
  /**
   * APP-552: this answer cannot be chosen now, and why (visible under the label, read by the screen reader). The row stays
   * focusable with `aria-disabled="true"`; clicking or pressing it does nothing. Never a silent grey row.
   */
  disabledReason?: string;
};

/** Pure (exported for tests): the row a single list selects after an arrow/Home/End key, skipping unavailable rows. */
export function choiceSelectable(options: Pick<ChoiceOption, "disabledReason">[], to: number | null): boolean {
  return to != null && !!options[to] && !options[to]!.disabledReason;
}

type Common = {
  options: ChoiceOption[];
  /** Accessible name of the group (the question). */
  label: string;
  /** id of a visible element that names the group instead (the question heading). */
  labelledBy?: string;
  className?: string;
  id?: string;
  /** "compact" (APP-546): short labels in two columns, 44 px rows (long lists like sectors). Default: one 56 px row each. */
  density?: "default" | "compact";
};

export type ChoiceListProps =
  | (Common & { type: "multi"; value: string[]; onChange: (value: string[]) => void; max?: number; maxReason?: string })
  | (Common & { type: "single"; value: string; onChange: (value: string) => void });

/** Pure (exported for tests): next value of a multi list after toggling `v`; null when the limit blocks it. */
export function toggleChoice(current: string[], v: string, max?: number): string[] | null {
  if (current.includes(v)) return current.filter((x) => x !== v);
  if (max != null && current.length >= max) return null;
  return [...current, v];
}

/** Pure (exported for tests): index reached from `from` with an arrow/Home/End key in a list of `n` rows; null otherwise. */
export function choiceStep(key: string, from: number, n: number): number | null {
  if (n === 0) return null;
  if (key === "ArrowDown" || key === "ArrowRight") return (from + 1) % n;
  if (key === "ArrowUp" || key === "ArrowLeft") return (from - 1 + n) % n;
  if (key === "Home") return 0;
  if (key === "End") return n - 1;
  return null;
}

export function ChoiceList(props: ChoiceListProps) {
  const auto = React.useId();
  const id = props.id ?? `choice-${auto}`;
  const reasonId = `${id}-reason`;
  const refs = React.useRef<(HTMLButtonElement | null)[]>([]);

  if (props.type === "multi") {
    const { options, value, onChange, max, maxReason } = props;
    const full = max != null && value.length >= max;
    return (
      <div className={cn("v2-choice", props.density === "compact" && "v2-choice--compact", props.className)} id={id}>
        <div role="group" aria-label={props.labelledBy ? undefined : props.label} aria-labelledby={props.labelledBy} className="v2-choice-list">
          {options.map((o) => {
            const on = value.includes(o.value);
            const blocked = (!on && full) || !!o.disabledReason;
            const why = o.disabledReason ? `${id}-why-${o.value}` : blocked && maxReason ? reasonId : undefined;
            return (
              <button
                key={o.value}
                type="button"
                role="checkbox"
                aria-checked={on}
                aria-disabled={blocked || undefined}
                aria-describedby={blocked ? why : undefined}
                data-on={on ? "" : undefined}
                className="v2-choice-row"
                onClick={() => {
                  if (o.disabledReason) return;
                  const next = toggleChoice(value, o.value, max);
                  if (next) onChange(next);
                }}
              >
                <span className="v2-choice-mark v2-choice-mark--box" aria-hidden="true">
                  {on ? <Check className="size-3.5" strokeWidth={3} /> : null}
                </span>
                <span className="v2-choice-text">
                  <span className="v2-choice-label">{o.label}</span>
                  {o.description ? <span className="v2-choice-desc">{o.description}</span> : null}
                  {o.disabledReason ? (
                    <span className="v2-choice-desc" id={`${id}-why-${o.value}`}>
                      {o.disabledReason}
                    </span>
                  ) : null}
                </span>
              </button>
            );
          })}
        </div>
        {full && maxReason ? (
          <p id={reasonId} className="v2-choice-reason" aria-live="polite">
            {maxReason}
          </p>
        ) : null}
      </div>
    );
  }

  const { options, value, onChange } = props;
  const sel = Math.max(0, options.findIndex((o) => o.value === value));
  return (
    <div
      role="radiogroup"
      aria-label={props.labelledBy ? undefined : props.label}
      aria-labelledby={props.labelledBy}
      id={id}
      className={cn("v2-choice v2-choice-list", props.density === "compact" && "v2-choice--compact", props.className)}
      onKeyDown={(e) => {
        const from = refs.current.findIndex((el) => el === document.activeElement);
        const to = choiceStep(e.key, from < 0 ? sel : from, options.length);
        if (to == null) return;
        e.preventDefault();
        // An unavailable row takes the focus (its reason is read) but is never selected.
        if (choiceSelectable(options, to)) onChange(options[to]!.value);
        refs.current[to]?.focus();
      }}
    >
      {options.map((o, i) => {
        const on = o.value === value;
        const why = o.disabledReason ? `${id}-why-${o.value}` : undefined;
        return (
          <button
            key={o.value}
            ref={(el) => {
              refs.current[i] = el;
            }}
            type="button"
            role="radio"
            aria-checked={on}
            aria-disabled={o.disabledReason ? true : undefined}
            aria-describedby={why}
            tabIndex={i === sel ? 0 : -1}
            data-on={on ? "" : undefined}
            className="v2-choice-row"
            onClick={() => !o.disabledReason && onChange(o.value)}
          >
            <span className="v2-choice-mark v2-choice-mark--radio" aria-hidden="true" />
            <span className="v2-choice-text">
              <span className="v2-choice-label">{o.label}</span>
              {o.description ? <span className="v2-choice-desc">{o.description}</span> : null}
              {o.disabledReason ? (
                <span className="v2-choice-desc" id={why}>
                  {o.disabledReason}
                </span>
              ) : null}
            </span>
          </button>
        );
      })}
    </div>
  );
}

"use client";

import * as React from "react";
import { Popover } from "radix-ui";
import { Check, Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";
import { focusFirstInvalid, useField } from "./field";
import { useLayersCopy } from "../hooks/use-layers-copy";

/**
 * Combobox v2 (APP-513, biblioteca §8): a text field with suggestions (platform names, job titles). The typed text is the
 * value; picking a suggestion fills it (and calls `onSelect` with the option, e.g. to keep a job slug). Free text stays
 * valid unless the screen says otherwise.
 *
 * - ARIA 1.2 combobox: the input has `role="combobox"`, `aria-expanded`, `aria-controls` and `aria-activedescendant`;
 *   the list is a `listbox` of `option`s (optionally in `group`s). Focus never leaves the input.
 * - Keyboard: ↓/↑ move (↓ opens), Enter picks the active option, Esc closes the list (a second Esc reaches the dialog),
 *   Home/End stay in the text. Tab closes and moves on.
 * - The list opens only on typing, ↓/↑ or a click: never on focus alone, so focusing the first invalid field after a
 *   submit leaves its error message visible (APP-513 review).
 * - The list is a Radix Popover anchored to the field (portal, so a dialog's scroll never clips it), same width,
 *   below the field, flips up near the bottom. Options look like the Select's.
 * - Filtering: by default case- and accent-insensitive "contains" on label and description; pass `filter={false}` when
 *   the options already come filtered (server search). Up to `max` options (8).
 * - Inside a Field it takes the id, label, hint/error and `required` from the Field, like Input and Select.
 */
export type ComboboxOption = { value: string; label: string; description?: string; group?: string; disabled?: boolean };

export type ComboboxProps = {
  value: string;
  onValueChange: (text: string) => void;
  onSelect?: (option: ComboboxOption) => void;
  options: ComboboxOption[];
  placeholder?: string;
  /** Shown in the open list when nothing matches (omit to keep the list closed then). */
  emptyText?: string;
  loading?: boolean;
  /** Text read while `loading` (e.g. "A procurar…"). */
  loadingText?: string;
  filter?: boolean;
  max?: number;
  id?: string;
  name?: string;
  disabled?: boolean;
  invalid?: boolean;
  required?: boolean;
  icon?: React.ReactNode;
  autoFocus?: boolean;
  inputMode?: React.HTMLAttributes<HTMLInputElement>["inputMode"];
  /** Needed only outside a Field. */
  "aria-label"?: string;
  className?: string;
  /**
   * V9 QA M2 · Enter with no option highlighted: called instead of submitting the surrounding form (e.g. a wizard step
   * whose Enter advances). Without it, Enter keeps the browser's default.
   */
  onEnter?: (text: string) => void;
};

const fold = (s: string) => s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();

/** Pure: the options shown for a query (exported for tests). */
export function comboboxMatches(options: ComboboxOption[], query: string, opts: { filter?: boolean; max?: number } = {}) {
  const max = opts.max ?? 8;
  if (opts.filter === false) return options.slice(0, max);
  const q = fold(query.trim());
  const hits = q ? options.filter((o) => fold(`${o.label} ${o.description ?? ""}`).includes(q)) : options;
  return hits.slice(0, max);
}

/** Pure: next active index for ↓/↑, skipping disabled options; -1 when there is nothing to move to. */
export function comboboxStep(items: Pick<ComboboxOption, "disabled">[], from: number, dir: 1 | -1) {
  if (!items.some((o) => !o.disabled)) return -1;
  let i = from;
  for (let n = 0; n < items.length; n++) {
    i = (i + dir + items.length) % items.length;
    if (!items[i].disabled) return i;
  }
  return -1;
}

/**
 * What Enter does (V9 QA M2, tested): "pick" the highlighted option; else "enter" (the `onEnter` handler, never the
 * surrounding form's submit); else "default" (the browser's own Enter).
 */
export function comboboxEnter(expanded: boolean, hasActive: boolean, hasOnEnter: boolean): "pick" | "enter" | "default" {
  if (expanded && hasActive) return "pick";
  return hasOnEnter ? "enter" : "default";
}

export const Combobox = React.forwardRef<HTMLInputElement, ComboboxProps>(function Combobox(
  {
    value, onValueChange, onSelect, options, placeholder, emptyText, loading, loadingText, filter, max, id: idProp, name, disabled, invalid, required, icon,
    autoFocus, inputMode, "aria-label": ariaLabel, className, onEnter,
  },
  ref,
) {
  const field = useField();
  const copy = useLayersCopy();
  const auto = React.useId();
  const id = idProp ?? field?.id ?? `c${auto}`;
  const listId = `${id}-list`;
  const [open, setOpen] = React.useState(false);
  const [active, setActive] = React.useState(-1);
  const inputRef = React.useRef<HTMLInputElement | null>(null);
  const anchorRef = React.useRef<HTMLDivElement>(null);
  const shown = React.useMemo(() => comboboxMatches(options, value, { filter, max }), [options, value, filter, max]);
  const isInvalid = Boolean(invalid ?? field?.invalid);
  const off = Boolean(disabled ?? field?.disabled);
  const isRequired = Boolean(required ?? field?.required);
  const hasList = shown.length > 0 || Boolean(loading) || Boolean(emptyText && value.trim());
  const expanded = open && hasList && !off;

  React.useEffect(() => {
    setActive((a) => (a >= shown.length ? -1 : a));
  }, [shown.length]);

  const pick = (o: ComboboxOption) => {
    if (o.disabled) return;
    field?.clearInvalid();
    onValueChange(o.label);
    onSelect?.(o);
    setOpen(false);
    setActive(-1);
  };

  const onKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      if (!open) setOpen(true);
      setActive((a) => comboboxStep(shown, a < 0 && e.key === "ArrowUp" ? 0 : a, e.key === "ArrowDown" ? 1 : -1));
    } else if (e.key === "Enter" && comboboxEnter(expanded, active >= 0 && !!shown[active], !!onEnter) === "pick") {
      e.preventDefault();
      pick(shown[active]);
    } else if (e.key === "Enter" && onEnter) {
      e.preventDefault();
      setOpen(false);
      setActive(-1);
      onEnter(value);
    } else if (e.key === "Escape" && expanded) {
      // Close the list only; Radix stops the dialog from closing because the popover is the top layer.
      setOpen(false);
      setActive(-1);
    } else if (e.key === "Tab") {
      setOpen(false);
    }
  };

  // Group headers in order of first appearance.
  const groups: { name: string | undefined; items: { o: ComboboxOption; i: number }[] }[] = [];
  shown.forEach((o, i) => {
    const g = groups.find((x) => x.name === o.group);
    if (g) g.items.push({ o, i });
    else groups.push({ name: o.group, items: [{ o, i }] });
  });
  const optionId = (i: number) => `${id}-opt-${i}`;

  return (
    <Popover.Root open={expanded} onOpenChange={(o) => !o && setOpen(false)}>
      <Popover.Anchor asChild>
        <div
          ref={anchorRef}
          className={cn("v2-input v2-combobox", className)}
          data-slot="v2-combobox"
          data-invalid={isInvalid ? "" : undefined}
          data-disabled={off ? "" : undefined}
        >
          {icon ? <span className="v2-input-icon" aria-hidden="true">{icon}</span> : null}
          <input
            ref={(el) => {
              inputRef.current = el;
              if (typeof ref === "function") ref(el);
              else if (ref) ref.current = el;
            }}
            id={id}
            name={name}
            type="text"
            role="combobox"
            autoComplete="off"
            autoFocus={autoFocus}
            inputMode={inputMode}
            placeholder={placeholder}
            value={value}
            disabled={off}
            required={isRequired || undefined}
            aria-required={isRequired || undefined}
            aria-invalid={isInvalid || undefined}
            aria-describedby={field?.describedBy}
            aria-label={field ? undefined : ariaLabel}
            aria-autocomplete="list"
            aria-expanded={expanded}
            aria-controls={listId}
            aria-activedescendant={expanded && active >= 0 ? optionId(active) : undefined}
            onChange={(e) => {
              field?.clearInvalid();
              onValueChange(e.target.value);
              setOpen(true);
              setActive(-1);
            }}
            onClick={() => setOpen(true)}
            onKeyDown={onKeyDown}
            onInvalid={(e) => {
              if (field && !e.defaultPrevented) {
                e.preventDefault();
                field.reportInvalid(copy.required);
                focusFirstInvalid(e.currentTarget);
              }
            }}
          />
        </div>
      </Popover.Anchor>
      <Popover.Portal>
        <Popover.Content
          className="v2-combobox-content"
          side="bottom"
          align="start"
          sideOffset={6}
          collisionPadding={8}
          avoidCollisions
          // Focus stays in the input: the list is driven by aria-activedescendant.
          onOpenAutoFocus={(e) => e.preventDefault()}
          onCloseAutoFocus={(e) => e.preventDefault()}
          onInteractOutside={(e) => {
            if (anchorRef.current?.contains(e.target as Node)) e.preventDefault();
          }}
        >
          <div id={listId} role="listbox" aria-labelledby={field?.labelId} aria-label={field ? undefined : ariaLabel} className="v2-select-viewport">
            {loading ? (
              <div className="v2-combobox-status" role="status">
                <Loader2 className="v2-combobox-spin" aria-hidden="true" />
                {loadingText ?? ""}
              </div>
            ) : null}
            {groups.map((g, gi) => {
              const items = g.items.map(({ o, i }) => (
                <div
                  key={`${o.value}-${i}`}
                  id={optionId(i)}
                  role="option"
                  aria-selected={i === active}
                  aria-disabled={o.disabled || undefined}
                  className="v2-select-item v2-combobox-item"
                  data-highlighted={i === active ? "" : undefined}
                  data-disabled={o.disabled ? "" : undefined}
                  onMouseDown={(e) => e.preventDefault()}
                  onMouseMove={() => !o.disabled && setActive(i)}
                  onClick={() => pick(o)}
                >
                  <span className="v2-combobox-text">
                    <span className="v2-combobox-label">{o.label}</span>
                    {o.description ? <span className="v2-combobox-desc">{o.description}</span> : null}
                  </span>
                  {value === o.label ? (
                    <span className="v2-select-check">
                      <Check aria-hidden="true" />
                    </span>
                  ) : null}
                </div>
              ));
              return g.name ? (
                <div key={g.name} role="group" aria-labelledby={`${id}-g${gi}`}>
                  <div id={`${id}-g${gi}`} className="v2-combobox-group" role="presentation">
                    {g.name}
                  </div>
                  {items}
                </div>
              ) : (
                <React.Fragment key={`g${gi}`}>{items}</React.Fragment>
              );
            })}
            {!loading && shown.length === 0 && emptyText ? <div className="v2-combobox-status">{emptyText}</div> : null}
          </div>
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
});

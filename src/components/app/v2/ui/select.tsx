"use client";

import * as React from "react";
import { Select as SelectPrimitive } from "radix-ui";
import { Check, ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";
import { useField } from "./field";

/**
 * Select v2 (PLANO_REDESIGN_UX_UI.md §4.5, APP-506): one API, two renderings chosen by CSS width, never by JavaScript
 * (no hydration mismatch, no flash):
 *
 * - **≥ 560 px:** Radix Select (listbox in a popover, keyboard, typeahead), styled like the Input.
 * - **< 560 px:** a native `<select>` styled the same, because the system picker is the better control on phones.
 *
 * The hidden one is `display: none`, so it is out of the accessibility tree. Ids: the Radix trigger takes the field id (the
 * `<label for>` points at it); the native select takes `${id}-native` and is named by the label through `aria-labelledby`.
 * `name` goes only on the native select (always in the DOM, kept in sync), so a form posts the value once.
 */
export type SelectOption<T extends string = string> = { value: T; label: string; disabled?: boolean };

export type SelectProps<T extends string = string> = {
  options: SelectOption<T>[];
  value: T | "";
  onValueChange: (value: T) => void;
  placeholder?: string;
  id?: string;
  name?: string;
  disabled?: boolean;
  invalid?: boolean;
  required?: boolean;
  /** Needed only when the Select is not inside a Field (no visible label). */
  "aria-label"?: string;
  className?: string;
  /** Kit and screenshot bank only. */
  force?: "hover" | "focus";
};

export function Select<T extends string = string>({
  options, value, onValueChange, placeholder, id: idProp, name, disabled, invalid, required, "aria-label": ariaLabel, className, force,
}: SelectProps<T>) {
  const field = useField();
  const auto = React.useId();
  const id = idProp ?? field?.id ?? `s${auto}`;
  const isInvalid = Boolean(invalid ?? field?.invalid);
  const off = Boolean(disabled ?? field?.disabled);
  const describedBy = field?.describedBy;
  const labelledBy = field ? field.labelId : undefined;

  return (
    <div className={cn("v2-select", className)} data-slot="v2-select" data-invalid={isInvalid ? "" : undefined} data-disabled={off ? "" : undefined}>
      {/* Desktop: Radix */}
      <div className="v2-select-rich">
        <SelectPrimitive.Root value={value || undefined} onValueChange={(v) => onValueChange(v as T)} disabled={off} required={required}>
          <SelectPrimitive.Trigger
            id={id}
            className="v2-select-trigger"
            aria-label={ariaLabel}
            aria-invalid={isInvalid || undefined}
            aria-describedby={describedBy}
            data-force={force}
          >
            <SelectPrimitive.Value placeholder={placeholder} />
            <SelectPrimitive.Icon className="v2-select-chev">
              <ChevronDown aria-hidden="true" />
            </SelectPrimitive.Icon>
          </SelectPrimitive.Trigger>
          <SelectPrimitive.Portal>
            {/* Inside the v2 scope so the tokens apply in the portal. */}
            <SelectPrimitive.Content className="v2-select-content" position="popper" sideOffset={6} collisionPadding={8}>
              <SelectPrimitive.Viewport className="v2-select-viewport">
                {options.map((o) => (
                  <SelectPrimitive.Item key={o.value} value={o.value} disabled={o.disabled} className="v2-select-item">
                    <SelectPrimitive.ItemText>{o.label}</SelectPrimitive.ItemText>
                    <SelectPrimitive.ItemIndicator className="v2-select-check">
                      <Check aria-hidden="true" />
                    </SelectPrimitive.ItemIndicator>
                  </SelectPrimitive.Item>
                ))}
              </SelectPrimitive.Viewport>
            </SelectPrimitive.Content>
          </SelectPrimitive.Portal>
        </SelectPrimitive.Root>
      </div>

      {/* Narrow screens: native */}
      <div className="v2-select-native" data-force={force}>
        <select
          id={`${id}-native`}
          name={name}
          value={value}
          disabled={off}
          required={required}
          aria-labelledby={labelledBy}
          aria-label={labelledBy ? undefined : ariaLabel}
          aria-invalid={isInvalid || undefined}
          aria-describedby={describedBy}
          onChange={(e) => onValueChange(e.target.value as T)}
        >
          {placeholder || !value ? (
            <option value="" disabled>
              {placeholder ?? ""}
            </option>
          ) : null}
          {options.map((o) => (
            <option key={o.value} value={o.value} disabled={o.disabled}>
              {o.label}
            </option>
          ))}
        </select>
        <ChevronDown className="v2-select-chev" aria-hidden="true" />
      </div>
    </div>
  );
}

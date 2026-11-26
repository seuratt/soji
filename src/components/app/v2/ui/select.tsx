"use client";

import * as React from "react";
import { Select as SelectPrimitive } from "radix-ui";
import { Check, ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";
import { focusFirstInvalid, useField } from "./field";

/**
 * Select v2 (PLANO_REDESIGN_UX_UI.md §4.5, APP-506): one API, **one control in the DOM** at a time.
 *
 * - **Narrow (< 560 px):** a native `<select>` styled like the Input; the system picker is the better control on phones.
 * - **Wide:** Radix Select (listbox in a popover below the trigger, keyboard, typeahead). Radix renders its own hidden
 *   `<select>` inside forms, so `name` and `required` go to it and the form posts and validates exactly one control.
 *
 * The mode comes from `matchMedia` through `useSyncExternalStore`. Server HTML and the hydration pass are native
 * (mobile-first); a wide screen switches to Radix right after hydration. No `display:none` copy is left behind.
 * TODO APP-511: follow the App container width instead of the viewport.
 *
 * Validation: a native `invalid` event (required and empty) is caught on the wrapper (capture phase, so the hidden Radix
 * select is covered too); inside a Field the message goes to the Field's error slot ("Escolhe uma opção." by default)
 * and the trigger gets focus. Outside a Field the control is marked invalid and focused.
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

const NARROW = "(max-width: 559px)";
function subscribe(cb: () => void) {
  const m = window.matchMedia(NARROW);
  m.addEventListener("change", cb);
  return () => m.removeEventListener("change", cb);
}
/** true on narrow screens; true on the server and during hydration (mobile-first). */
export function useNarrowSelect() {
  return React.useSyncExternalStore(subscribe, () => window.matchMedia(NARROW).matches, () => true);
}

export const SELECT_DEFAULT_INVALID = "Escolhe uma opção.";

/**
 * Value handed to Radix: always a string, so the Root is controlled from the first render. `""` shows the placeholder
 * (Radix `shouldShowPlaceholder`). Passing `undefined` first and a value later made Radix warn about switching from
 * uncontrolled to controlled on the first pick.
 */
export function radixSelectValue(value: string | null | undefined): string {
  return value ?? "";
}

export function Select<T extends string = string>({
  options, value, onValueChange, placeholder, id: idProp, name, disabled, invalid, required, "aria-label": ariaLabel, className, force,
}: SelectProps<T>) {
  const field = useField();
  const auto = React.useId();
  const id = idProp ?? field?.id ?? `s${auto}`;
  const narrow = useNarrowSelect();
  const [localInvalid, setLocalInvalid] = React.useState(false);
  const isInvalid = Boolean(invalid ?? (field?.invalid || localInvalid));
  const off = Boolean(disabled ?? field?.disabled);
  const isRequired = Boolean(required ?? field?.required);
  const describedBy = field?.describedBy;
  const wrapRef = React.useRef<HTMLDivElement>(null);
  const controlRef = React.useRef<HTMLElement | null>(null);

  // `invalid` does not bubble; a capture listener on the wrapper sees it for the native select and for Radix's hidden one.
  React.useEffect(() => {
    const wrap = wrapRef.current;
    if (!wrap) return;
    const onInvalidCapture = (e: Event) => {
      e.preventDefault();
      if (field) field.reportInvalid(SELECT_DEFAULT_INVALID);
      else setLocalInvalid(true);
      focusFirstInvalid(controlRef.current);
    };
    wrap.addEventListener("invalid", onInvalidCapture, true);
    return () => wrap.removeEventListener("invalid", onInvalidCapture, true);
  }, [field]);

  const change = (v: string) => {
    field?.clearInvalid();
    setLocalInvalid(false);
    onValueChange(v as T);
  };

  return (
    <div
      ref={wrapRef}
      className={cn("v2-select", className)}
      data-slot="v2-select"
      data-mode={narrow ? "native" : "rich"}
      data-invalid={isInvalid ? "" : undefined}
      data-disabled={off ? "" : undefined}
    >
      {narrow ? (
        <div className="v2-select-native" data-force={force}>
          <select
            ref={(el) => {
              controlRef.current = el;
            }}
            id={id}
            name={name}
            value={value}
            disabled={off}
            required={isRequired || undefined}
            aria-label={field ? undefined : ariaLabel}
            aria-invalid={isInvalid || undefined}
            aria-describedby={describedBy}
            onChange={(e) => change(e.target.value)}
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
      ) : (
        <SelectPrimitive.Root value={radixSelectValue(value)} onValueChange={change} disabled={off} required={isRequired} name={name}>
          <SelectPrimitive.Trigger
            ref={(el) => {
              controlRef.current = el;
            }}
            id={id}
            className="v2-select-trigger"
            aria-label={field ? undefined : ariaLabel}
            aria-required={isRequired || undefined}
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
            {/* Below the trigger like the menus, same width, scrolls inside when long. */}
            <SelectPrimitive.Content className="v2-select-content" position="popper" side="bottom" align="start" sideOffset={6} collisionPadding={8} avoidCollisions>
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
      )}
    </div>
  );
}

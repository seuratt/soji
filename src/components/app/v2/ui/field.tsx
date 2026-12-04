"use client";

import * as React from "react";
import { CircleAlert, X } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * Field + Input v2 (PLANO_REDESIGN_UX_UI.md §4.5, APP-506).
 *
 * - The label is always visible (never placeholder-only). Hint and error sit under the control and are linked with
 *   `aria-describedby`; the error sets `aria-invalid` and shows an icon + text (never colour alone).
 * - Field hands the ids, `required` and the error state to its control through context, so `<Input>`, `<Select>` and
 *   `<Checkbox>` inside a Field are wired without props. A control outside a Field works on its own.
 * - Native validation: when the browser rejects the control on submit (`invalid` event), the Field shows the message in
 *   its own error slot (the `invalidMessage` prop, or the control's default) instead of the browser bubble, and the
 *   message clears as soon as the value changes. An explicit `error` prop always wins.
 * - Input: 40 px (44 on narrow screens), control border (≥ 3:1), hover fg-3, focus brand border + 3 px brand-soft halo.
 */
type FieldCtx = {
  id: string;
  labelId: string;
  describedBy?: string;
  invalid: boolean;
  required?: boolean;
  disabled?: boolean;
  /** Called by the control on a native `invalid` event; `fallback` is the control's default message. */
  reportInvalid: (fallback: string) => void;
  clearInvalid: () => void;
};
const FieldContext = React.createContext<FieldCtx | null>(null);

/**
 * On submit the browser fires `invalid` on every failing control, in document order. Only the first one takes focus
 * (like the browser's own behaviour); the flag resets on the next task.
 */
let focusTaken = false;
export function focusFirstInvalid(el: HTMLElement | null | undefined) {
  if (focusTaken || !el) return;
  focusTaken = true;
  el.focus();
  setTimeout(() => {
    focusTaken = false;
  }, 0);
}
export const useField = () => React.useContext(FieldContext);

export type FieldProps = {
  label: React.ReactNode;
  /**
   * An `<InfoTip>` after the label (04/12): "what does this field really ask for?". It sits beside the `<label>`, not
   * inside it, so a click on it never focuses the control and its name is not read as part of the control's name.
   */
  info?: React.ReactNode;
  hint?: React.ReactNode;
  error?: React.ReactNode;
  /** Message shown when native validation fails (e.g. a required field left empty). */
  invalidMessage?: string;
  /** Marks the field as required: the `*` is drawn and the control gets `required` (and `aria-required`). */
  required?: boolean;
  disabled?: boolean;
  id?: string;
  className?: string;
  children: React.ReactNode;
};

export function Field({ label, info, hint, error, invalidMessage, required, disabled, id: idProp, className, children }: FieldProps) {
  const auto = React.useId();
  const id = idProp ?? `f${auto}`;
  const [nativeError, setNativeError] = React.useState<string | null>(null);
  const shown = error ?? nativeError;
  const hintId = hint ? `${id}-hint` : undefined;
  const errorId = shown ? `${id}-error` : undefined;

  const reportInvalid = React.useCallback((fallback: string) => setNativeError(invalidMessage ?? fallback), [invalidMessage]);
  const clearInvalid = React.useCallback(() => setNativeError(null), []);

  const ctx: FieldCtx = {
    id,
    labelId: `${id}-label`,
    describedBy: [errorId, hintId].filter(Boolean).join(" ") || undefined,
    invalid: Boolean(shown),
    required,
    disabled,
    reportInvalid,
    clearInvalid,
  };
  const labelEl = (
    <label className="v2-field-label" id={ctx.labelId} htmlFor={id}>
      {label}
      {required ? <span className="v2-field-req" aria-hidden="true"> *</span> : null}
    </label>
  );
  return (
    <FieldContext.Provider value={ctx}>
      <div className={cn("v2-field", className)} data-slot="v2-field" data-invalid={shown ? "" : undefined}>
        {info ? (
          <div className="v2-field-head">
            {labelEl}
            {info}
          </div>
        ) : (
          labelEl
        )}
        {children}
        {shown ? (
          <p className="v2-field-error" id={errorId}>
            <CircleAlert aria-hidden="true" />
            <span>{shown}</span>
          </p>
        ) : null}
        {hint ? (
          <p className="v2-field-hint" id={hintId}>
            {hint}
          </p>
        ) : null}
      </div>
    </FieldContext.Provider>
  );
}

export type InputProps = React.InputHTMLAttributes<HTMLInputElement> & {
  /** Lucide icon on the left (decorative). */
  icon?: React.ReactNode;
  /** Content on the right inside the box (e.g. a unit). For a clear button use `onClear`. */
  end?: React.ReactNode;
  /**
   * Clear button (×) shown while the field has a value (APP-516): 28 px visual, 36 px hit area (44 px on phones).
   * Needs `clearLabel` ("Limpar pesquisa"). Focus stays in the field after clearing.
   */
  onClear?: () => void;
  clearLabel?: string;
  invalid?: boolean;
  /** Kit and screenshot bank only. */
  force?: "hover" | "focus";
};

export const Input = React.forwardRef<HTMLInputElement, InputProps>(function Input(
  { icon, end, onClear, clearLabel, invalid, force, className, id, disabled, required, onInvalid, onChange, "aria-describedby": describedBy, ...rest },
  ref,
) {
  const inner = React.useRef<HTMLInputElement | null>(null);
  const setRef = React.useCallback(
    (el: HTMLInputElement | null) => {
      inner.current = el;
      if (typeof ref === "function") ref(el);
      else if (ref) ref.current = el;
    },
    [ref],
  );
  const hasValue = rest.value != null ? String(rest.value) !== "" : false;
  const field = useField();
  const isInvalid = Boolean(invalid ?? field?.invalid);
  const off = Boolean(disabled ?? field?.disabled);
  const isRequired = Boolean(required ?? field?.required);
  return (
    <div
      className={cn("v2-input", className)}
      data-slot="v2-input"
      data-invalid={isInvalid ? "" : undefined}
      data-disabled={off ? "" : undefined}
      data-force={force}
    >
      {icon ? <span className="v2-input-icon" aria-hidden="true">{icon}</span> : null}
      <input
        ref={setRef}
        id={id ?? field?.id}
        disabled={off}
        required={isRequired || undefined}
        aria-required={isRequired || undefined}
        aria-invalid={isInvalid || undefined}
        aria-describedby={[describedBy, field?.describedBy].filter(Boolean).join(" ") || undefined}
        onInvalid={(e) => {
          onInvalid?.(e);
          if (field && !e.defaultPrevented) {
            e.preventDefault(); // the Field shows the message; no browser bubble
            field.reportInvalid(e.currentTarget.validity.valueMissing ? "Preenche este campo." : e.currentTarget.validationMessage || "Verifica este campo.");
            focusFirstInvalid(e.currentTarget);
          }
        }}
        onChange={(e) => {
          field?.clearInvalid();
          onChange?.(e);
        }}
        {...rest}
      />
      {onClear && hasValue && !off ? (
        <button
          type="button"
          className="v2-input-clear"
          aria-label={clearLabel}
          onClick={() => {
            onClear();
            inner.current?.focus();
          }}
        >
          <X aria-hidden="true" />
        </button>
      ) : null}
      {end ? <span className="v2-input-end">{end}</span> : null}
    </div>
  );
});

export type TextareaProps = React.TextareaHTMLAttributes<HTMLTextAreaElement> & {
  invalid?: boolean;
  /** Visible rows before it grows by dragging (default 5). */
  rows?: number;
  /** Kit and screenshot bank only. */
  force?: "hover" | "focus";
};

/**
 * Multi-line text (APP-519, the application note): the same box, states and Field wiring as `Input` (label, hint, error,
 * required, disabled), 22 px lines, resizable vertically only. 16 px text on phones (no iOS zoom), 15 px on desktop.
 */
export const Textarea = React.forwardRef<HTMLTextAreaElement, TextareaProps>(function Textarea(
  { invalid, force, className, id, disabled, required, rows = 5, onChange, "aria-describedby": describedBy, ...rest },
  ref,
) {
  const field = useField();
  const isInvalid = Boolean(invalid ?? field?.invalid);
  const off = Boolean(disabled ?? field?.disabled);
  const isRequired = Boolean(required ?? field?.required);
  return (
    <div className={cn("v2-input v2-input--area", className)} data-slot="v2-textarea" data-invalid={isInvalid ? "" : undefined} data-disabled={off ? "" : undefined} data-force={force}>
      <textarea
        ref={ref}
        id={id ?? field?.id}
        rows={rows}
        disabled={off}
        required={isRequired || undefined}
        aria-required={isRequired || undefined}
        aria-invalid={isInvalid || undefined}
        aria-describedby={[describedBy, field?.describedBy].filter(Boolean).join(" ") || undefined}
        onChange={(e) => {
          field?.clearInvalid();
          onChange?.(e);
        }}
        {...rest}
      />
    </div>
  );
});

"use client";

import * as React from "react";
import { CircleAlert } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * Field + Input v2 (PLANO_REDESIGN_UX_UI.md §4.5, APP-506).
 *
 * - The label is always visible (never placeholder-only). Hint and error sit under the control and are linked with
 *   `aria-describedby`; the error sets `aria-invalid` and shows an icon + text (never colour alone).
 * - Field hands the ids to its control through context, so `<Input>`, `<Select>` and `<Checkbox>` inside a Field are wired
 *   without props. A control outside a Field works on its own.
 * - Input: 40 px (44 on narrow screens), strong border, hover fg-3, focus brand border + 3 px brand-soft halo, error danger.
 */
type FieldCtx = { id: string; labelId: string; describedBy?: string; invalid: boolean; disabled?: boolean };
const FieldContext = React.createContext<FieldCtx | null>(null);
export const useField = () => React.useContext(FieldContext);

export type FieldProps = {
  label: React.ReactNode;
  hint?: React.ReactNode;
  error?: React.ReactNode;
  /** Visually marks the field as required (the control still needs `required` for the browser). */
  required?: boolean;
  disabled?: boolean;
  id?: string;
  className?: string;
  children: React.ReactNode;
};

export function Field({ label, hint, error, required, disabled, id: idProp, className, children }: FieldProps) {
  const auto = React.useId();
  const id = idProp ?? `f${auto}`;
  const hintId = hint ? `${id}-hint` : undefined;
  const errorId = error ? `${id}-error` : undefined;
  const ctx: FieldCtx = {
    id,
    labelId: `${id}-label`,
    describedBy: [errorId, hintId].filter(Boolean).join(" ") || undefined,
    invalid: Boolean(error),
    disabled,
  };
  return (
    <FieldContext.Provider value={ctx}>
      <div className={cn("v2-field", className)} data-slot="v2-field" data-invalid={error ? "" : undefined}>
        <label className="v2-field-label" id={ctx.labelId} htmlFor={id}>
          {label}
          {required ? <span className="v2-field-req" aria-hidden="true"> *</span> : null}
        </label>
        {children}
        {error ? (
          <p className="v2-field-error" id={errorId}>
            <CircleAlert aria-hidden="true" />
            <span>{error}</span>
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
  /** Content on the right inside the box (e.g. a clear button or a unit). */
  end?: React.ReactNode;
  invalid?: boolean;
  /** Kit and screenshot bank only. */
  force?: "hover" | "focus";
};

export const Input = React.forwardRef<HTMLInputElement, InputProps>(function Input(
  { icon, end, invalid, force, className, id, disabled, "aria-describedby": describedBy, ...rest },
  ref,
) {
  const field = useField();
  const isInvalid = Boolean(invalid ?? field?.invalid);
  const off = Boolean(disabled ?? field?.disabled);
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
        ref={ref}
        id={id ?? field?.id}
        disabled={off}
        aria-invalid={isInvalid || undefined}
        aria-describedby={[describedBy, field?.describedBy].filter(Boolean).join(" ") || undefined}
        {...rest}
      />
      {end ? <span className="v2-input-end">{end}</span> : null}
    </div>
  );
});

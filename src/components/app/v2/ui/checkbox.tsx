"use client";

import * as React from "react";
import { Checkbox as CheckboxPrimitive } from "radix-ui";
import { Check, Minus } from "lucide-react";
import { cn } from "@/lib/utils";
import { focusFirstInvalid, useField } from "./field";

/**
 * Checkbox v2 (PLANO_REDESIGN_UX_UI.md §4.5, APP-506): Radix, 22 px box, radius 7, white check on brand, scale .9 while
 * pressed, control border ≥ 3:1. The visible box stays 22 px; a pseudo-element extends the hit area to 44 px on touch screens.
 *
 * **Spacing rule for screens:** neighbouring checkboxes (or any touch controls) need ≥ 24 px between them, otherwise the
 * 44 px touch areas overlap and a tap between two can toggle the wrong one (WCAG 2.5.8). With `label` the text is part of
 * the target, so rows of labelled checkboxes are fine with the default gap.
 *
 * With `label`, the box and the text form one `<label>` (clicking the text toggles it). `required` (or a required Field)
 * goes to Radix's form input; a failed native check is shown in the Field's error slot.
 */
export type CheckboxProps = Omit<React.ComponentPropsWithoutRef<typeof CheckboxPrimitive.Root>, "children"> & {
  label?: React.ReactNode;
  /**
   * Unavailable but still explained (same idea as Button's `disabledReason`): the box stays focusable with
   * `aria-disabled="true"`, clicks and Space are ignored, and `aria-describedby` points at a VISIBLE reason. Pass the
   * reason's element id (e.g. the list caption "3 de 3 marcadas · desmarca uma para trocar"). Use `disabled` only when
   * there is nothing to explain.
   */
  unavailableReasonId?: string;
  /** Kit and screenshot bank only. */
  force?: "hover" | "press" | "focus";
};

export const Checkbox = React.forwardRef<HTMLButtonElement, CheckboxProps>(function Checkbox(
  { label, force, className, id: idProp, disabled, required, onCheckedChange, unavailableReasonId, onClick, onKeyDown, "aria-describedby": describedByProp, ...rest },
  ref,
) {
  const field = useField();
  const auto = React.useId();
  const id = idProp ?? (label ? `c${auto}` : field?.id);
  const off = Boolean(disabled ?? field?.disabled);
  const unavailable = !off && !!unavailableReasonId;
  const describedBy = [field?.describedBy, describedByProp, unavailable ? unavailableReasonId : null].filter(Boolean).join(" ") || undefined;
  const isRequired = Boolean(required ?? field?.required);
  const wrapRef = React.useRef<HTMLSpanElement>(null);
  const boxRef = React.useRef<HTMLButtonElement | null>(null);

  React.useEffect(() => {
    const wrap = wrapRef.current;
    if (!wrap || !field) return;
    const onInvalidCapture = (e: Event) => {
      e.preventDefault();
      field.reportInvalid("Marca esta opção para continuar.");
      focusFirstInvalid(boxRef.current);
    };
    wrap.addEventListener("invalid", onInvalidCapture, true);
    return () => wrap.removeEventListener("invalid", onInvalidCapture, true);
  }, [field]);

  const box = (
    <CheckboxPrimitive.Root
      ref={(el) => {
        boxRef.current = el;
        if (typeof ref === "function") ref(el);
        else if (ref) ref.current = el;
      }}
      id={id}
      disabled={off}
      required={isRequired}
      aria-required={isRequired || undefined}
      aria-describedby={describedBy}
      aria-disabled={unavailable || undefined}
      data-unavailable={unavailable ? "" : undefined}
      onClick={(e) => {
        // aria-disabled: focusable, never toggles.
        if (unavailable) e.preventDefault();
        onClick?.(e);
      }}
      onKeyDown={(e) => {
        if (unavailable && (e.key === " " || e.key === "Enter")) e.preventDefault();
        onKeyDown?.(e);
      }}
      aria-invalid={field?.invalid || undefined}
      className="v2-check"
      data-slot="v2-checkbox"
      data-force={force}
      onCheckedChange={(v) => {
        if (unavailable) return;
        field?.clearInvalid();
        onCheckedChange?.(v);
      }}
      {...rest}
    >
      <CheckboxPrimitive.Indicator className="v2-check-ind" forceMount>
        {rest.checked === "indeterminate" ? <Minus aria-hidden="true" /> : <Check aria-hidden="true" />}
      </CheckboxPrimitive.Indicator>
    </CheckboxPrimitive.Root>
  );

  return (
    <span ref={wrapRef} className={cn(label ? "v2-check-row" : "v2-check-wrap", className)} data-disabled={off || unavailable ? "" : undefined}>
      {box}
      {label ? (
        <label htmlFor={id} className="v2-check-label">
          {label}
        </label>
      ) : null}
    </span>
  );
});

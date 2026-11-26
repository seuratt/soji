"use client";

import * as React from "react";
import { Checkbox as CheckboxPrimitive } from "radix-ui";
import { Check, Minus } from "lucide-react";
import { cn } from "@/lib/utils";
import { useField } from "./field";

/**
 * Checkbox v2 (PLANO_REDESIGN_UX_UI.md §4.5, APP-506): Radix, 22 px box, radius 7, white check on brand, scale .9 while
 * pressed. The visible box stays 22 px; a pseudo-element extends the hit area to 44 px on touch screens.
 * With `label`, the box and the text form one `<label>` (clicking the text toggles it).
 */
export type CheckboxProps = Omit<React.ComponentPropsWithoutRef<typeof CheckboxPrimitive.Root>, "children"> & {
  label?: React.ReactNode;
  /** Kit and screenshot bank only. */
  force?: "hover" | "press" | "focus";
};

export const Checkbox = React.forwardRef<HTMLButtonElement, CheckboxProps>(function Checkbox(
  { label, force, className, id: idProp, disabled, ...rest },
  ref,
) {
  const field = useField();
  const auto = React.useId();
  const id = idProp ?? (label ? `c${auto}` : field?.id);
  const off = Boolean(disabled ?? field?.disabled);

  const box = (
    <CheckboxPrimitive.Root
      ref={ref}
      id={id}
      disabled={off}
      aria-describedby={field?.describedBy}
      aria-invalid={field?.invalid || undefined}
      className={cn("v2-check", !label && className)}
      data-slot="v2-checkbox"
      data-force={force}
      {...rest}
    >
      <CheckboxPrimitive.Indicator className="v2-check-ind" forceMount>
        {rest.checked === "indeterminate" ? <Minus aria-hidden="true" /> : <Check aria-hidden="true" />}
      </CheckboxPrimitive.Indicator>
    </CheckboxPrimitive.Root>
  );

  if (!label) return box;
  return (
    <span className={cn("v2-check-row", className)} data-disabled={off ? "" : undefined}>
      {box}
      <label htmlFor={id} className="v2-check-label">
        {label}
      </label>
    </span>
  );
});

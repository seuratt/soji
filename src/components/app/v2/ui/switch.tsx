"use client";

import * as React from "react";
import { Switch as SwitchPrimitive } from "radix-ui";
import { cn } from "@/lib/utils";

/**
 * Switch v2 (APP-532): an on/off setting that applies to something ongoing (e-mail choices, a public profile). Radix
 * `role="switch"`, 40×24 track with a 18 px thumb; the thumb slides with `transform` only; on = brand. The visible track
 * stays small, the hit area is 44 px on touch screens (pseudo-element).
 *
 * With `label` it renders a whole setting row: label (and optional `description`) on the left, the switch on the right,
 * one `<label>` so clicking the text toggles it. The accessible name is the label; the description is its description.
 *
 * `unavailableReason`: same rule as Button/Checkbox: never a silent grey control. The switch stays focusable with
 * `aria-disabled`, ignores clicks and keys, and the reason is shown under the label and read as its description.
 */
export type SwitchProps = Omit<React.ComponentPropsWithoutRef<typeof SwitchPrimitive.Root>, "children"> & {
  label?: React.ReactNode;
  description?: React.ReactNode;
  unavailableReason?: React.ReactNode;
  /** Kit and screenshot bank only. */
  force?: "hover" | "press" | "focus";
};

export const Switch = React.forwardRef<HTMLButtonElement, SwitchProps>(function Switch(
  { label, description, unavailableReason, force, className, id: idProp, disabled, onCheckedChange, onClick, onKeyDown, "aria-describedby": describedByProp, ...rest },
  ref,
) {
  const auto = React.useId();
  const id = idProp ?? `s${auto}`;
  const descId = description != null ? `${id}-d` : undefined;
  const reasonId = unavailableReason != null && !disabled ? `${id}-r` : undefined;
  const unavailable = !!reasonId;
  const describedBy = [describedByProp, descId, reasonId].filter(Boolean).join(" ") || undefined;

  const control = (
    <SwitchPrimitive.Root
      ref={ref}
      id={id}
      disabled={disabled}
      aria-describedby={describedBy}
      aria-disabled={unavailable || undefined}
      data-unavailable={unavailable ? "" : undefined}
      data-force={force}
      className={cn("v2-switch", !label && className)}
      data-slot="v2-switch"
      onClick={(e) => {
        if (unavailable) e.preventDefault();
        onClick?.(e);
      }}
      onKeyDown={(e) => {
        if (unavailable && (e.key === " " || e.key === "Enter")) e.preventDefault();
        onKeyDown?.(e);
      }}
      onCheckedChange={(v) => {
        if (unavailable) return;
        onCheckedChange?.(v);
      }}
      {...rest}
    >
      <SwitchPrimitive.Thumb className="v2-switch-thumb" />
    </SwitchPrimitive.Root>
  );

  if (!label) return control;
  return (
    <div className={cn("v2-switch-row", className)} data-disabled={disabled || unavailable ? "" : undefined}>
      <span className="v2-switch-text">
        <label htmlFor={id} className="v2-label v2-switch-label">
          {label}
        </label>
        {description != null && (
          <span id={descId} className="v2-meta v2-switch-desc">
            {description}
          </span>
        )}
        {reasonId && (
          <span id={reasonId} className="v2-meta v2-switch-desc">
            {unavailableReason}
          </span>
        )}
      </span>
      {control}
    </div>
  );
});

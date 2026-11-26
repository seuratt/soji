"use client";

import * as React from "react";
import { DropdownMenu as MenuPrimitive } from "radix-ui";
import { Check } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * Menu v2 (PLANO_REDESIGN_UX_UI.md §4.7, APP-507): the "⋯" of rows and headers, status pickers, Filtros, Alertas.
 * Radix DropdownMenu (arrows, typeahead, Esc, focus back to the trigger), aligned to the end of the trigger,
 * 38 px items with an 18 px icon, `danger` items in red, `caption` group labels, `pop` entrance in `--v2-dur-quick`.
 */
/**
 * Non-modal by default: a modal Radix menu sets `aria-hidden` on the rest of the page, which still contains focusable
 * elements (axe `aria-hidden-focus`). Keyboard, Esc, outside click and focus return work the same.
 */
export function Menu({ modal = false, ...props }: React.ComponentProps<typeof MenuPrimitive.Root>) {
  return <MenuPrimitive.Root modal={modal} {...props} />;
}
export const MenuTrigger = MenuPrimitive.Trigger;
export const MenuGroup = MenuPrimitive.Group;
export const MenuRadioGroup = MenuPrimitive.RadioGroup;

export function MenuContent({
  className,
  align = "end",
  sideOffset = 6,
  ...props
}: React.ComponentProps<typeof MenuPrimitive.Content>) {
  return (
    <MenuPrimitive.Portal>
      <MenuPrimitive.Content align={align} sideOffset={sideOffset} collisionPadding={8} className={cn("v2-menu", className)} {...props} />
    </MenuPrimitive.Portal>
  );
}

type ItemExtra = { icon?: React.ReactNode; danger?: boolean };

export function MenuItem({ className, icon, danger, children, ...props }: React.ComponentProps<typeof MenuPrimitive.Item> & ItemExtra) {
  return (
    <MenuPrimitive.Item className={cn("v2-menu-item", danger && "v2-menu-item--danger", className)} {...props}>
      {icon && <span className="v2-menu-icon" aria-hidden="true">{icon}</span>}
      <span className="v2-menu-text">{children}</span>
    </MenuPrimitive.Item>
  );
}

export function MenuCheckboxItem({ className, children, ...props }: React.ComponentProps<typeof MenuPrimitive.CheckboxItem>) {
  return (
    <MenuPrimitive.CheckboxItem className={cn("v2-menu-item v2-menu-item--check", className)} {...props}>
      <span className="v2-menu-icon" aria-hidden="true">
        <MenuPrimitive.ItemIndicator>
          <Check />
        </MenuPrimitive.ItemIndicator>
      </span>
      <span className="v2-menu-text">{children}</span>
    </MenuPrimitive.CheckboxItem>
  );
}

export function MenuRadioItem({ className, children, ...props }: React.ComponentProps<typeof MenuPrimitive.RadioItem>) {
  return (
    <MenuPrimitive.RadioItem className={cn("v2-menu-item v2-menu-item--check", className)} {...props}>
      <span className="v2-menu-icon" aria-hidden="true">
        <MenuPrimitive.ItemIndicator>
          <Check />
        </MenuPrimitive.ItemIndicator>
      </span>
      <span className="v2-menu-text">{children}</span>
    </MenuPrimitive.RadioItem>
  );
}

export function MenuLabel({ className, ...props }: React.ComponentProps<typeof MenuPrimitive.Label>) {
  return <MenuPrimitive.Label className={cn("v2-menu-label", className)} {...props} />;
}

export function MenuSeparator({ className, ...props }: React.ComponentProps<typeof MenuPrimitive.Separator>) {
  return <MenuPrimitive.Separator className={cn("v2-menu-sep", className)} {...props} />;
}

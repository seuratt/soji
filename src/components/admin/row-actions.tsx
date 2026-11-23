"use client";

import Link from "next/link";
import type { LucideIcon } from "lucide-react";
import { MoreHorizontal } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";

export type RowAction = {
  id: string;
  label: string;
  icon: LucideIcon;
  onClick?: () => void;
  href?: string;
  /** Opens in a new tab (use for links to the public site / downloads). */
  external?: boolean;
  destructive?: boolean;
  disabled?: boolean;
};

/** Max actions visible in a row. With more, the 3rd slot becomes the "⋯" menu. */
export const MAX_VISIBLE_ACTIONS = 3;

const iconButton =
  "size-8 text-muted-foreground hover:text-foreground focus-visible:bg-accent data-[state=open]:bg-accent data-[state=open]:text-foreground";
const destructiveIconButton =
  "hover:bg-destructive/10 hover:text-destructive focus-visible:bg-destructive/10 focus-visible:text-destructive";

function ActionIcon({ action }: { action: RowAction }) {
  const className = cn(iconButton, action.destructive && destructiveIconButton);
  const content = (
    <>
      <action.icon className="size-4" />
      <span className="sr-only">{action.label}</span>
    </>
  );

  const button = action.href ? (
    <Button variant="ghost" size="icon" className={className} disabled={action.disabled} asChild>
      {action.external ? (
        <a href={action.href} target="_blank" rel="noopener noreferrer">
          {content}
        </a>
      ) : (
        <Link href={action.href}>{content}</Link>
      )}
    </Button>
  ) : (
    <Button
      type="button"
      variant="ghost"
      size="icon"
      className={className}
      disabled={action.disabled}
      onClick={action.onClick}
    >
      {content}
    </Button>
  );

  return (
    <Tooltip>
      <TooltipTrigger asChild>{button}</TooltipTrigger>
      <TooltipContent>{action.label}</TooltipContent>
    </Tooltip>
  );
}

/**
 * Icon-only row actions. No border and no background at rest; the background
 * only appears on hover / focus / open. At most 3 slots: if there are more than
 * 3 actions, the last slot is a "⋯" dropdown holding the remaining ones.
 */
export function RowActionButtons({
  actions,
  className,
}: {
  actions: RowAction[];
  className?: string;
}) {
  const overflow = actions.length > MAX_VISIBLE_ACTIONS;
  const visible = overflow ? actions.slice(0, MAX_VISIBLE_ACTIONS - 1) : actions;
  const rest = overflow ? actions.slice(MAX_VISIBLE_ACTIONS - 1) : [];
  const normalRest = rest.filter((a) => !a.destructive);
  const destructiveRest = rest.filter((a) => a.destructive);

  return (
    <div className={cn("flex items-center justify-end gap-0.5", className)}>
      {visible.map((action) => (
        <ActionIcon key={action.id} action={action} />
      ))}
      {overflow && (
        <DropdownMenu>
          <Tooltip>
            <TooltipTrigger asChild>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" size="icon" className={iconButton}>
                  <MoreHorizontal className="size-4" />
                  <span className="sr-only">More actions</span>
                </Button>
              </DropdownMenuTrigger>
            </TooltipTrigger>
            <TooltipContent>More actions</TooltipContent>
          </Tooltip>
          <DropdownMenuContent align="end">
            {normalRest.map((action) => (
              <MenuItem key={action.id} action={action} />
            ))}
            {normalRest.length > 0 && destructiveRest.length > 0 && <DropdownMenuSeparator />}
            {destructiveRest.map((action) => (
              <MenuItem key={action.id} action={action} />
            ))}
          </DropdownMenuContent>
        </DropdownMenu>
      )}
    </div>
  );
}

function MenuItem({ action }: { action: RowAction }) {
  const inner = (
    <>
      <action.icon />
      {action.label}
    </>
  );
  if (action.href) {
    return (
      <DropdownMenuItem asChild disabled={action.disabled} variant={action.destructive ? "destructive" : "default"}>
        {action.external ? (
          <a href={action.href} target="_blank" rel="noopener noreferrer">
            {inner}
          </a>
        ) : (
          <Link href={action.href}>{inner}</Link>
        )}
      </DropdownMenuItem>
    );
  }
  return (
    <DropdownMenuItem
      disabled={action.disabled}
      variant={action.destructive ? "destructive" : "default"}
      onSelect={() => action.onClick?.()}
    >
      {inner}
    </DropdownMenuItem>
  );
}

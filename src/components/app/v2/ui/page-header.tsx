"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, Ellipsis } from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "./button";
import { Menu, MenuContent, MenuItem, MenuSeparator, MenuTrigger } from "./menu";

/**
 * PageHeader v2 (PLANO_REDESIGN_UX_UI.md §6, APP-512): the head of every App page, always in this order —
 * optional BackLink → title + one-line description, actions on the right → PageTabs (via `tabs`) → the page.
 *
 * Actions are described, not rendered by the page, so the header can enforce the rules and adapt them to the width:
 * - at most **one** `primary` (a single object, not a list) and at most one `secondary`; the rest goes to `menu` (⋯);
 * - from 900 px (`data-app-w="wide"`): primary and secondary are buttons, the menu is a ⋯ icon button;
 * - below 900 px the header shows only title and description (+ the ⋯ when there is anything to show): the primary
 *   and the secondary move into the ⋯ menu, first, unless `primary.mobile === "hide"` because the page already
 *   offers it elsewhere (the floating + of the shell, a toolbar button).
 */
export type PageAction = {
  label: string;
  icon?: React.ReactNode;
  href?: string;
  onSelect?: () => void;
  disabled?: boolean;
  /** Why it is unavailable (shown under the button on desktop; appended to the menu item label on mobile). */
  disabledReason?: string;
  loading?: boolean;
};

export type PageMenuAction = Omit<PageAction, "loading" | "disabledReason"> & { danger?: boolean };

export type PageHeaderProps = {
  title: React.ReactNode;
  description?: React.ReactNode;
  /** The page's single main action. `mobile: "hide"` when the page offers it elsewhere below 900 px. */
  primary?: PageAction & { mobile?: "menu" | "hide" };
  secondary?: PageAction;
  menu?: PageMenuAction[];
  /** Accessible name of the ⋯ button (e.g. "Mais ações"). Required when the ⋯ can appear. */
  menuLabel?: string;
  back?: { href: string; label: string };
  /** PageTabs (or another bar) that must sit right under the title. */
  tabs?: React.ReactNode;
  className?: string;
};

function ActionButton({ action, variant }: { action: PageAction; variant: "primary" | "secondary" }) {
  const content = (
    <>
      {action.icon && <span aria-hidden="true">{action.icon}</span>}
      {action.label}
    </>
  );
  if (action.href && !action.disabled && !action.loading) {
    return (
      <Button asChild variant={variant}>
        <Link href={action.href}>{content}</Link>
      </Button>
    );
  }
  return (
    <Button
      variant={variant}
      onClick={action.onSelect}
      disabled={action.disabled}
      disabledReason={action.disabledReason}
      reasonPlacement="tooltip"
      loading={action.loading}
    >
      {content}
    </Button>
  );
}

function ActionItem({ action, danger, className }: { action: PageMenuAction | PageAction; danger?: boolean; className?: string }) {
  const router = useRouter();
  const reason = "disabledReason" in action && action.disabled && action.disabledReason ? ` · ${action.disabledReason}` : "";
  const onSelect = action.href ? () => router.push(action.href as string) : action.onSelect;
  return (
    <MenuItem icon={action.icon} danger={danger} disabled={action.disabled} onSelect={onSelect} className={className}>
      {action.label}
      {reason}
    </MenuItem>
  );
}

export function PageHeader({ title, description, primary, secondary, menu = [], menuLabel, back, tabs, className }: PageHeaderProps) {
  const mobileFirst = [primary && primary.mobile !== "hide" ? primary : null, secondary ?? null].filter(Boolean) as PageAction[];
  const hasDesktopMenu = menu.length > 0;
  const hasMobileMenu = mobileFirst.length > 0 || menu.length > 0;
  return (
    <header className={cn("v2-ph", className)} data-slot="v2-page-header">
      {back && <BackLink href={back.href} label={back.label} />}
      <div className="v2-ph-row">
        <div className="v2-ph-text">
          <h1 className="v2-title v2-ph-title">{title}</h1>
          {description != null && <p className="v2-ph-desc">{description}</p>}
        </div>
        {(primary || secondary || hasMobileMenu) && (
          <div className="v2-ph-actions">
            {secondary && (
              <span className="v2-ph-wide">
                <ActionButton action={secondary} variant="secondary" />
              </span>
            )}
            {hasMobileMenu && (
              <span className={cn(!hasDesktopMenu && "v2-ph-narrow")}>
                <Menu>
                  <MenuTrigger asChild>
                    <Button variant="icon" aria-label={menuLabel ?? "…"}>
                      <Ellipsis />
                    </Button>
                  </MenuTrigger>
                  <MenuContent>
                    {mobileFirst.map((a, i) => (
                      <ActionItem key={`m${i}`} action={a} className="v2-ph-narrow-item" />
                    ))}
                    {mobileFirst.length > 0 && menu.length > 0 && <MenuSeparator className="v2-ph-narrow-item" />}
                    {menu.map((a, i) => (
                      <ActionItem key={i} action={a} danger={a.danger} />
                    ))}
                  </MenuContent>
                </Menu>
              </span>
            )}
            {primary && (
              <span className="v2-ph-wide">
                <ActionButton action={primary} variant="primary" />
              </span>
            )}
          </div>
        )}
      </div>
      {tabs && <div className="v2-ph-tabs">{tabs}</div>}
    </header>
  );
}

/**
 * BackLink (APP-512): "← Dinheiro" above the title of pages opened from a destination's menu (Ferramentas, Perfil).
 * Discreet: meta size, fg-3, underline on hover, 44 px tall touch target on phones.
 */
export function BackLink({ href, label, className }: { href: string; label: string; className?: string }) {
  return (
    <Link href={href} className={cn("v2-back", className)} data-slot="v2-back-link">
      <ArrowLeft aria-hidden="true" />
      <span>{label}</span>
    </Link>
  );
}

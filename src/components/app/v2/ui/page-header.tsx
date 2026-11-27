"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, ChevronDown, Ellipsis } from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "./button";
import { Menu, MenuContent, MenuItem, MenuLabel, MenuRadioGroup, MenuRadioItem, MenuSeparator, MenuTrigger } from "./menu";
import { useLayersCopy } from "../hooks/use-layers-copy";
import { useReportPageTitle } from "../hooks/page-title";
import { announceNav } from "@/components/app/v2/hooks/nav-event";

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
 * - a running action (`loading`) is disabled in the menu and says "A carregar…"; a ⋯ whose items would all be
 *   unavailable is not rendered (so a disabled primary's reason is not shown below 900 px — show it in the page).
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
  /**
   * A setting with a few values ("Alertas: diários", APP-516): the button opens a Menu with one radio group instead of
   * running an action. `label` already shows the current value. In the ⋯ below 900 px it becomes a labelled group.
   */
  choices?: PageChoices;
  /**
   * A small set of destinations ("Ferramentas" in Dinheiro, APP-525): the button opens a Menu with these items instead
   * of running an action (a chevron follows the label). In the ⋯ below 900 px they become a group titled `label`.
   */
  items?: PageMenuAction[];
};

export type PageChoices = {
  /** Group label inside the menu ("Alertas de vagas por e-mail"). Defaults to `label`. */
  heading?: string;
  value: string;
  options: { value: string; label: string }[];
  onChange: (value: string) => void;
};

export type PageMenuAction = Omit<PageAction, "disabledReason"> & { danger?: boolean };

export type PageHeaderProps = {
  title: React.ReactNode;
  description?: React.ReactNode;
  /** The page's single main action. `mobile: "hide"` when the page offers it elsewhere below 900 px. */
  primary?: PageAction & { mobile?: "menu" | "hide" };
  /** `mobile: "hide"` when the page offers it elsewhere below 900 px (Vagas puts Alertas at the end of Filtros). */
  secondary?: PageAction & { mobile?: "menu" | "hide" };
  menu?: PageMenuAction[];
  /** Accessible name of the ⋯ button. Defaults to the App copy ("Mais ações" / "More actions" / "Más acciones"). */
  menuLabel?: string;
  back?: { href: string; label: string };
  /** PageTabs (or another bar) that must sit right under the title. */
  tabs?: React.ReactNode;
  /**
   * `greeting` (APP-521, Hoje only): the title is the display greeting (28/34/650) and the description is the state
   * line in body text (15/22, fg-2, wraps, may contain <b>). Same h1, actions and ⋯ rules as the default.
   */
  variant?: "default" | "greeting";
  /**
   * Something that identifies the page's subject, before the title (APP-529, Perfil: the 64 px avatar beside the
   * person's name). Decorative or labelled by the title; never an action.
   */
  leading?: React.ReactNode;
  /**
   * APP-532 C (QA M5): the description wraps in full instead of being clipped to 1 line (2 below 900 px). Use only when
   * the description carries something the person must read (e.g. "avisamos-te no sino" on Revisão humana).
   */
  descriptionWrap?: boolean;
  className?: string;
};

function ChoiceGroup({ choices, className }: { choices: PageChoices; className?: string }) {
  return (
    <MenuRadioGroup value={choices.value} onValueChange={choices.onChange}>
      {choices.options.map((o) => (
        <MenuRadioItem key={o.value} value={o.value} className={className}>
          {o.label}
        </MenuRadioItem>
      ))}
    </MenuRadioGroup>
  );
}

function ActionButton({ action, variant }: { action: PageAction; variant: "primary" | "secondary" }) {
  const lc = useLayersCopy();
  const content = (
    <>
      {action.icon && <span aria-hidden="true">{action.icon}</span>}
      {action.label}
    </>
  );
  if (action.items && action.items.length > 0 && actionUsable(action)) {
    return (
      <Menu>
        <MenuTrigger asChild>
          <Button variant={variant}>
            {content}
            <ChevronDown aria-hidden="true" />
          </Button>
        </MenuTrigger>
        <MenuContent>
          {action.items.map((a, i) => (
            <ActionItem key={i} action={a} danger={a.danger} loadingText={lc.loading} />
          ))}
        </MenuContent>
      </Menu>
    );
  }
  if (action.choices) {
    const off = action.disabled || action.loading;
    if (off) {
      return (
        <Button variant={variant} disabled={action.disabled} disabledReason={action.disabledReason} reasonPlacement="tooltip" loading={action.loading}>
          {content}
        </Button>
      );
    }
    return (
      <Menu>
        <MenuTrigger asChild>
          <Button variant={variant}>{content}</Button>
        </MenuTrigger>
        <MenuContent>
          <MenuLabel>{action.choices.heading ?? action.label}</MenuLabel>
          <ChoiceGroup choices={action.choices} />
        </MenuContent>
      </Menu>
    );
  }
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

/** An action can be chosen only when it is neither disabled nor running. */
export function actionUsable(a: Pick<PageAction, "disabled" | "loading">): boolean {
  return !a.disabled && !a.loading;
}

/**
 * Menu item state for an action (APP-512): a running action is disabled (aria-disabled, never fires) and says so;
 * a disabled one carries its reason after the label.
 */
export function menuItemState(a: PageMenuAction | PageAction, loadingText: string): { disabled: boolean; busy: boolean; suffix: string } {
  const busy = !!a.loading;
  const reason = "disabledReason" in a && a.disabled && a.disabledReason ? a.disabledReason : "";
  return { disabled: !actionUsable(a), busy, suffix: busy ? ` · ${loadingText}` : reason ? ` · ${reason}` : "" };
}

/**
 * Which ⋯ menus exist (APP-512): below 900 px it carries the primary (unless `mobile: "hide"`), the secondary and the
 * menu; from 900 px only the menu. A ⋯ whose items would all be unavailable is not rendered at all (no dead menu).
 */
export function pageMenuPlan(primary: PageHeaderProps["primary"], secondary: PageHeaderProps["secondary"], menu: PageMenuAction[]) {
  const mobileFirst = [primary && primary.mobile !== "hide" ? primary : null, secondary && secondary.mobile !== "hide" ? secondary : null].filter(Boolean) as PageAction[];
  return {
    mobileFirst,
    desktop: menu.some(actionUsable),
    mobile: [...mobileFirst, ...menu].some(actionUsable),
  };
}

function ActionItem({ action, danger, className, loadingText }: { action: PageMenuAction | PageAction; danger?: boolean; className?: string; loadingText: string }) {
  const router = useRouter();
  const st = menuItemState(action, loadingText);
  if (action.items && action.items.length > 0 && !st.disabled) {
    return (
      <>
        <MenuLabel className={className}>{action.label}</MenuLabel>
        {action.items.map((a, i) => (
          <ActionItem key={i} action={a} danger={a.danger} className={className} loadingText={loadingText} />
        ))}
      </>
    );
  }
  if ("choices" in action && action.choices && !st.disabled) {
    return (
      <>
        <MenuLabel className={className}>{action.choices.heading ?? action.label}</MenuLabel>
        <ChoiceGroup choices={action.choices} className={className} />
      </>
    );
  }
  const onSelect = action.href ? () => { announceNav(action.href as string); router.push(action.href as string); } : action.onSelect;
  return (
    <MenuItem icon={action.icon} danger={danger} disabled={st.disabled} aria-busy={st.busy || undefined} onSelect={onSelect} className={className}>
      {action.label}
      {st.suffix}
    </MenuItem>
  );
}

export function PageHeader({ title, description, primary, secondary, menu = [], menuLabel, back, tabs, variant = "default", leading, descriptionWrap, className }: PageHeaderProps) {
  const lc = useLayersCopy();
  useReportPageTitle(title);
  const plan = pageMenuPlan(primary, secondary, menu);
  const { mobileFirst } = plan;
  const hasDesktopMenu = plan.desktop;
  const hasMobileMenu = plan.mobile;
  return (
    <header className={cn("v2-ph", variant === "greeting" && "v2-ph--greeting", leading != null && "v2-ph--lead", descriptionWrap && "v2-ph--wrapdesc", className)} data-slot="v2-page-header">
      {back && <BackLink href={back.href} label={back.label} />}
      <div className="v2-ph-row">
        {leading != null && <span className="v2-ph-lead">{leading}</span>}
        <div className="v2-ph-text">
          <h1 className={cn(variant === "greeting" ? "v2-display" : "v2-title", "v2-ph-title")}>{title}</h1>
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
                    <Button variant="icon" aria-label={menuLabel ?? lc.moreActions}>
                      <Ellipsis />
                    </Button>
                  </MenuTrigger>
                  <MenuContent>
                    {mobileFirst.map((a, i) => (
                      <ActionItem key={`m${i}`} action={a} className="v2-ph-narrow-item" loadingText={lc.loading} />
                    ))}
                    {mobileFirst.length > 0 && menu.length > 0 && <MenuSeparator className="v2-ph-narrow-item" />}
                    {menu.map((a, i) => (
                      <ActionItem key={i} action={a} danger={a.danger} loadingText={lc.loading} />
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

"use client";

import * as React from "react";
import { useSearchParams } from "next/navigation";
import { CalendarRange, ClipboardCheck, Calculator, FileText, Landmark, Plus, Wallet, Wrench } from "lucide-react";
import { PageHeader, type PageMenuAction } from "@/components/app/v2/ui/page-header";
import { PageTabs } from "@/components/app/v2/ui/page-tabs";
import { TabContent } from "@/components/app/v2/ui/tab-content";
import { Button } from "@/components/app/v2/ui/button";
import { Menu, MenuContent, MenuItem, MenuTrigger } from "@/components/app/v2/ui/menu";
import { EmptyState } from "@/components/app/v2/ui/empty-state";
import { useCapture } from "@/components/app/v2/capture/capture-provider";
import { useUpgrade } from "@/components/app/v2/trial/trial-dialog";

import { MONEY_TABS, type MoneyTab, type MoneyV2Copy } from "@/lib/app/copy-money-v2";
import { useNavigate } from "@/components/app/v2/hooks/use-navigate";

export type MoneyToolHrefs = { vault: string; report: string; year: string; calculator: string; payouts: string; statement: string };

/**
 * Dinheiro v2 (APP-525, PLANO_REDESIGN_UX_UI.md §5.1/§5.2): one page with three tabs (Resumo · Movimentos · Plataformas,
 * `?tab=`), one primary ("+ Ganho" → Registar) and the rarely used tools in a "Ferramentas" menu (on narrow screens the
 * header shows no actions, so Ferramentas becomes the last item of the tab bar).
 *
 * The tab content is passed as `children` by the server page: until APP-526–528 it is the v1 board for that tab
 * (rendered outside `v2/`, so this screen never imports v1). `access`:
 * - `edit`: primary "+ Ganho";
 * - `read` (downgraded): no primary, the content says it is read-only;
 * - `locked` (free, never paid): the real page structure and one empty state with the single upsell (R4, APP-523).
 */
export function MoneyPage({
  c,
  tab,
  access,
  tools,
  showFootnote,
  hidePrimary,
  children,
}: {
  c: MoneyV2Copy;
  tab: MoneyTab;
  access: "edit" | "read" | "locked";
  tools: MoneyToolHrefs;
  showFootnote?: boolean;
  /** APP-526: the tab shows its own empty state with the primary ("Registar ganho"), so the header has none (one primary). */
  hidePrimary?: boolean;
  children?: React.ReactNode;
}) {
  const search = useSearchParams();
  const nav = useNavigate();
  const { openCapture } = useCapture();
  const upgrade = useUpgrade();

  const hrefFor = React.useCallback(
    (t: MoneyTab) => {
      const q = new URLSearchParams(search?.toString() ?? "");
      // Layers and filters of one tab never travel to another (APP-528 QA M1: a stale `platform=` in Resumo's link).
      for (const k of ["platform", "p", "t", "goal"]) q.delete(k);
      if (t === "summary") q.delete("tab");
      else q.set("tab", t);
      const qs = q.toString();
      return qs ? `?${qs}` : "?";
    },
    [search],
  );

  const toolItems: (PageMenuAction & { key: keyof MoneyToolHrefs })[] = [
    { key: "vault", label: c.toolItems.vault, icon: <Landmark />, href: tools.vault },
    { key: "report", label: c.toolItems.report, icon: <FileText />, href: tools.report },
    { key: "year", label: c.toolItems.year, icon: <CalendarRange />, href: tools.year },
    { key: "calculator", label: c.toolItems.calculator, icon: <Calculator />, href: tools.calculator },
    { key: "payouts", label: c.toolItems.payouts, icon: <Wallet />, href: tools.payouts },
    { key: "statement", label: c.toolItems.statement, icon: <ClipboardCheck />, href: tools.statement },
  ];

  const narrowTools = (
    <span className="v2-ph-narrow">
      <Menu>
        <MenuTrigger asChild>
          <Button variant="icon" aria-label={c.tools}>
            <Wrench />
          </Button>
        </MenuTrigger>
        <MenuContent>
          {toolItems.map((t) => (
            <MenuItem key={t.key} icon={t.icon} onSelect={() => { nav.push(t.href as string); }}>
              {t.label}
            </MenuItem>
          ))}
        </MenuContent>
      </Menu>
    </span>
  );

  return (
    <>
      <PageHeader
        title={c.title}
        description={c.description}
        primary={access === "edit" && !hidePrimary ? { label: c.add, icon: <Plus />, onSelect: () => openCapture("ganho"), mobile: "hide" } : undefined}
        secondary={{ label: c.tools, icon: <Wrench />, items: toolItems, mobile: "hide" }}
        tabs={
          <PageTabs<MoneyTab>
            ariaLabel={c.tabsLabel}
            value={tab}
            hrefFor={hrefFor}
            tabs={MONEY_TABS.map((t) => ({ value: t, label: c.tabs[t] }))}
            end={narrowTools}
          />
        }
      />
      {access === "locked" ? (
        <EmptyState
          illustration="money"
          title={c.locked.title}
          body={c.locked.body}
          primary={{ label: upgrade.trialAvailable ? c.locked.trial : c.locked.plan, onClick: () => upgrade.gate() }}
        />
      ) : (
        <TabContent tabKey={tab} className="v2-money-content" data-tab={tab} data-v2-pending-scope="">
          {children}
        </TabContent>
      )}
      {showFootnote && tab === "summary" && <p className="v2-caption v2-money-foot">{c.footnote}</p>}
    </>
  );
}

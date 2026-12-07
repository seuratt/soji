"use client";

import * as React from "react";
import { CalendarRange, FileDown, FileText } from "lucide-react";
import { Section } from "@/components/app/v2/ui/section";
import { Panel } from "@/components/app/v2/ui/panel";
import { List } from "@/components/app/v2/ui/list";
import { Row } from "@/components/app/v2/ui/row";
import { StatStrip } from "@/components/app/v2/ui/stat-strip";
import { TabContent } from "@/components/app/v2/ui/tab-content";
import { PageTabs } from "@/components/app/v2/ui/page-tabs";
import { EmptyState } from "@/components/app/v2/ui/empty-state";
import { BarChart, barChartSummary } from "@/components/app/v2/ui/bar-chart";
import type { REPORT_COPY } from "@/lib/app/copy-report";
import { fillCopy, type ToolsV2Copy } from "@/lib/app/copy-tools-v2";
import { ToolPage } from "./tool-shell";

type C = (typeof REPORT_COPY)["en"];

/** Everything the server already formatted with the shared money helpers (same numbers as v1, CSV and PDF). */
export type ReportView = {
  year: number;
  years: number[];
  paid: string;
  pending: string | null;
  expenses: string;
  net: string;
  hours: string;
  aside: string | null;
  empty: boolean;
  platforms: { key: string; name: string; paid: string; perHour: string | null; perHourTitle?: string; hours: string | null }[];
  months: { key: string; label: string; short: string; cents: number; text: string; current: boolean }[];
  currencies: string | null;
  note: string;
};

/**
 * Relatório anual v2 (APP-532 part B): the year as tabs (links, `?y=`), four numbers, then by platform (with the shared €/h)
 * and by month. Downloads: PDF is the page's primary, CSV and "O teu ano" sit in the ⋯. Free plan: one upsell.
 */
export function ReportScreen({
  c,
  v,
  view,
  back,
  hrefs,
  yearLabel,
  locked,
}: {
  c: C;
  v: ToolsV2Copy;
  view: ReportView | null;
  back: { href: string; label: string };
  hrefs: { base: string; csv: string; pdf: string; year: string };
  yearLabel: string;
  locked: boolean;
}) {
  const withData = view && !view.empty;
  return (
    <ToolPage
      header={{
        title: view ? `${c.title} ${view.year}` : c.title,
        description: c.intro,
        back,
        primary: withData ? { label: c.pdf, icon: <FileDown />, href: hrefs.pdf } : undefined,
        menu: withData
          ? [
              { label: c.csv, icon: <FileText />, href: hrefs.csv },
              { label: yearLabel, icon: <CalendarRange />, href: hrefs.year },
            ]
          : [{ label: yearLabel, icon: <CalendarRange />, href: hrefs.year }],
        tabs: view ? (
          <PageTabs<string> ariaLabel={v.report.yearNav} value={String(view.year)} hrefFor={(y) => `${hrefs.base}?y=${y}`} tabs={view.years.map((y) => ({ value: String(y), label: String(y) }))} />
        ) : undefined,
      }}
      locked={locked ? { title: c.title, body: c.intro, ...v.locked } : null}
    >
      {view && (
        <TabContent tabKey={String(view.year)} data-v2-pending-scope="">
          <StatStrip
            aria-label={`${c.title} ${view.year}`}
            items={[
              { label: c.paid, value: view.paid, sub: view.pending ? `${c.pending}: ${view.pending}` : undefined },
              { label: c.expenses, value: view.expenses },
              { label: c.net, value: view.net },
              { label: c.hours, value: view.hours, sub: view.aside ?? undefined },
            ]}
          />
          {view.empty ? (
            <EmptyState illustration="money" title={c.none} headingLevel={2} />
          ) : (
            <div className="v2-tools-pair">
              <Section title={c.byPlatform}>
                <List>
                  {view.platforms.map((p) => (
                    <Row
                      key={p.key}
                      title={p.name}
                      meta={[<span key="h" className="num" title={p.perHourTitle}>{fillCopy(v.report.perHourLabel, { v: p.perHour ?? "—" })}</span>, ...(p.hours ? [<span key="m" className="num">{p.hours}</span>] : [])]}
                      trailing={<span className="v2-label num">{p.paid}</span>}
                    />
                  ))}
                </List>
                {view.currencies && <p className="v2-caption v2-tools-note">{c.currencies}: {view.currencies}</p>}
              </Section>
              <Section title={c.byMonth}>
                <Panel>
                  {view.months.filter((m) => m.cents > 0).length >= 2 && (
                    <BarChart
                      items={view.months.map((m) => ({ key: m.key, label: m.short, value: m.cents, valueText: m.text, current: m.current }))}
                      ariaLabel={barChartSummary(v.report.monthsChart, view.months.map((m) => ({ label: m.label, valueText: m.text })))}
                    />
                  )}
                  {/* Only the months with income (a year of "—" rows says nothing); the chart above keeps the whole year. */}
                  <dl className="v2-kv v2-kv--months">
                    {view.months
                      .filter((m) => m.cents)
                      .map((m) => (
                        <div key={m.key}>
                          <dt className="capitalize">{m.label}</dt>
                          <dd className="num">{m.text}</dd>
                        </div>
                      ))}
                  </dl>
                </Panel>
              </Section>
            </div>
          )}
          <p className="v2-caption v2-tools-note">{view.note}</p>
        </TabContent>
      )}
    </ToolPage>
  );
}

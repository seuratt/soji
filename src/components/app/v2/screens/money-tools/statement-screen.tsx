"use client";

import * as React from "react";
import { AlertTriangle, ClipboardCheck, Clock, History } from "lucide-react";
import { Section } from "@/components/app/v2/ui/section";
import { Panel } from "@/components/app/v2/ui/panel";
import { List } from "@/components/app/v2/ui/list";
import { Row, RowIcon } from "@/components/app/v2/ui/row";
import { Chip } from "@/components/app/v2/ui/chip";
import { Button } from "@/components/app/v2/ui/button";
import { Field, Input } from "@/components/app/v2/ui/field";
import { InfoTip } from "@/components/app/v2/ui/info-tip";
import { StatStrip } from "@/components/app/v2/ui/stat-strip";
import { changeStatement } from "@/app/actions/app-statements";
import type { STATEMENT_COPY } from "@/lib/app/copy-statement";
import { fillCopy, type ToolsV2Copy } from "@/lib/app/copy-tools-v2";
import { ToolPage } from "./tool-shell";
import { StatementPasteV2 } from "./statement-paste";

type C = (typeof STATEMENT_COPY)["en"];

/** Everything the server computed for the page (same queries and maths as v1: statementTotals, explainedDifference). */
export type StatementView = {
  query: { platform: string; period: string; currency: string };
  periods: { key: string; href: string; title: string; meta: string[]; outstanding: string; closed: boolean; current: boolean }[];
  detail: null | {
    title: string;
    currency: string;
    exists: boolean;
    closed: boolean;
    stats: { expected: string; received: string; difference: string; explained: string; outstanding: string };
    execution: string;
    total: string;
    coverageWarn: boolean;
    otherCurrencyWarn: boolean;
    explanation: string | null;
    form: { expected: string; explained: string; explanation: string } | null;
    unassigned: { id: string; text: string }[] | null;
    reminder: boolean;
    closeMode: "close" | "reopen" | null;
    hidden: Record<string, string>;
    linked: { id: string; date: string; text: string; sub: string }[];
    cash: { total: string; rows: { id: string; date: string; text: string }[] };
    history: { key: string; action: string; at: string; who: string }[];
  };
  write: boolean;
  locale: string;
  /** The account day (YYYY-MM-DD) for the paste date rules. */
  today: string;
};

/**
 * Conferência mensal v2 (APP-532 part B). Same server action (`changeStatement`, forms) and numbers as v1; the
 * "Conferir N pagamentos pendentes" row in Movimentos lands here. Layout: pick a month → its summary, the forms to explain
 * and close it, what is linked, the month's cash and history; then the checked months and "Colar da folha".
 */
export function StatementScreen({ c, v, view, back, base, locked = false }: { c: C; v: ToolsV2Copy; view: StatementView; back: { href: string; label: string }; base: string; locked?: boolean }) {
  if (locked) return <ToolPage header={{ title: c.title, description: c.intro, back }} locked={{ title: c.title, body: c.intro, ...v.locked }} />;
  const d = view.detail;
  const hidden = d ? Object.entries(d.hidden).map(([k, val]) => <input type="hidden" key={k} name={k} value={val} />) : null;
  return (
    <ToolPage header={{ title: c.title, description: c.intro, back }}>
      <Section title={v.statement.reviewTitle}>
        <Panel>
          <form method="get" action={base} className="v2-stmt-pick">
            <Field label={c.platform} id="st-platform" required>
              <Input name="platform" maxLength={80} defaultValue={view.query.platform} />
            </Field>
            <Field label={c.period} id="st-period" required>
              <Input type="month" name="period" defaultValue={view.query.period} />
            </Field>
            <Field label={c.currency} id="st-currency" required>
              <Input name="currency" maxLength={3} pattern="[A-Z]{3}" defaultValue={view.query.currency} />
            </Field>
            <div className="v2-stmt-pick-go">
              <Button type="submit" variant={d ? "secondary" : "primary"}>
                {c.review}
              </Button>
            </div>
          </form>
        </Panel>
      </Section>

      {d && (
        <>
          <Section title={d.title} meta={d.currency} action={d.exists ? <Chip tone={d.closed ? "ok" : "neutral"}>{d.closed ? c.closed : c.open}</Chip> : undefined}>
            <StatStrip
              aria-label={v.statement.summaryLabel}
              items={[
                { label: c.expected, value: d.stats.expected },
                { label: c.received, value: d.stats.received },
                { label: c.difference, value: d.stats.difference },
                { label: c.explained, value: d.stats.explained },
                { label: c.outstanding, value: d.stats.outstanding },
              ]}
            />
            <List className="v2-stmt-time">
              <Row leading={<RowIcon icon={<Clock />} />} title={c.execution} trailing={<span className="num">{d.execution}</span>} />
              <Row leading={<RowIcon icon={<Clock />} />} title={c.totalTime} trailing={<span className="num">{d.total}</span>} />
            </List>
            {d.coverageWarn && (
              <p className="v2-stmt-warn v2-meta">
                <AlertTriangle aria-hidden className="size-4" /> {c.coverage}
              </p>
            )}
            {d.otherCurrencyWarn && (
              <p className="v2-stmt-warn v2-meta">
                <AlertTriangle aria-hidden className="size-4" /> {c.otherCurrency}
              </p>
            )}
            {d.explanation && <p className="v2-body v2-stmt-expl">{d.explanation}</p>}
          </Section>

          {d.form && (
            <Section title={c.explanation}>
              <Panel>
                <form action={changeStatement} className="v2-form-stack">
                  {hidden}
                  <div className="v2-form-grid">
                    <Field label={c.expected} id="st-expected" required info={<InfoTip label={fillCopy(v.help.label, { label: c.expected })} text={v.help.stExpected} />}>
                      <Input name="expected" inputMode="decimal" className="num" defaultValue={d.form.expected} />
                    </Field>
                    <Field label={c.confirmedExplained} id="st-explained" info={<InfoTip label={fillCopy(v.help.label, { label: c.confirmedExplained })} text={v.help.stExplained} />}>
                      <Input name="explained" inputMode="decimal" className="num" defaultValue={d.form.explained} />
                    </Field>
                  </div>
                  <Field label={c.explanation} id="st-explanation">
                    <Input name="explanation" maxLength={300} defaultValue={d.form.explanation} />
                  </Field>
                  <div className="v2-form-actions v2-form-actions--start">
                    <Button type="submit" variant="secondary" name="mode" value="save">
                      {c.save}
                    </Button>
                  </div>
                </form>
              </Panel>
            </Section>
          )}

          {d.unassigned && d.unassigned.length > 0 && (
            <Section title={c.unassigned} meta={String(d.unassigned.length)}>
              <List>
                {d.unassigned.map((e) => (
                  <Row
                    key={e.id}
                    title={<span className="num">{e.text}</span>}
                    titleText={e.text}
                    trailing={
                      <form action={changeStatement}>
                        {hidden}
                        <input type="hidden" name="entry" value={e.id} />
                        <Button type="submit" size="sm" variant="secondary" name="mode" value="assign">
                          {c.associate}
                        </Button>
                      </form>
                    }
                  />
                ))}
              </List>
            </Section>
          )}

          {d.reminder && (
            <Section title={c.createReminder}>
              <Panel>
                <form action={changeStatement} className="v2-stmt-remind">
                  {hidden}
                  <Field label={c.reminder} id="st-remind" required>
                    <Input type="date" name="date" />
                  </Field>
                  <div className="v2-stmt-pick-go">
                    <Button type="submit" variant="secondary" name="mode" value="remind">
                      {c.createReminder}
                    </Button>
                  </div>
                </form>
              </Panel>
            </Section>
          )}

          {d.closeMode && (
            <form action={changeStatement} className="v2-stmt-close">
              {hidden}
              {d.closeMode === "close" && <p className="v2-meta">{v.statement.closeHint}</p>}
              <Button type="submit" variant={d.closeMode === "close" ? "primary" : "secondary"} name="mode" value={d.closeMode}>
                {d.closeMode === "close" ? c.close : c.reopen}
              </Button>
            </form>
          )}

          <Section title={c.linked} meta={fillCopy(v.statement.linkedCount, { n: d.linked.length })}>
            {d.linked.length ? (
              <List>
                {d.linked.map((x) => (
                  <Row key={x.id} title={<span className="num">{x.text}</span>} titleText={x.text} meta={[x.date, x.sub]} />
                ))}
              </List>
            ) : (
              <p className="v2-meta">—</p>
            )}
          </Section>

          <Section title={c.cash} action={<span className="v2-label num">{d.cash.total}</span>}>
            {d.cash.rows.length ? (
              <List>
                {d.cash.rows.map((x) => (
                  <Row key={x.id} title={<span className="num">{x.text}</span>} titleText={x.text} meta={x.date} />
                ))}
              </List>
            ) : (
              <p className="v2-meta">—</p>
            )}
          </Section>

          {d.history.length > 0 && (
            <Section title={c.history}>
              <List>
                {d.history.map((h) => (
                  <Row key={h.key} leading={<RowIcon icon={<History />} />} title={h.action} meta={[h.at, h.who]} />
                ))}
              </List>
            </Section>
          )}
        </>
      )}

      <Section title={c.periods} meta={view.periods.length ? String(view.periods.length) : undefined}>
        {view.periods.length ? (
          <List>
            {view.periods.map((p) => (
              <Row
                key={p.key}
                href={p.href}
                aria-current={p.current ? "page" : undefined}
                leading={<RowIcon icon={<ClipboardCheck />} tone={p.closed ? "ok" : "neutral"} />}
                title={p.title}
                meta={p.meta}
                trailing={
                  <span className="v2-tools-amount">
                    <span className="v2-caption">{c.outstanding}</span>
                    <span className="num">{p.outstanding}</span>
                  </span>
                }
                actionLabel={<Chip size="sm" tone={p.closed ? "ok" : "neutral"}>{p.closed ? c.closed : c.open}</Chip>}
                chevron
              />
            ))}
          </List>
        ) : (
          <p className="v2-meta">{c.noPeriods}</p>
        )}
      </Section>

      <StatementPasteV2 c={c} v={v} write={view.write} today={view.today} />
    </ToolPage>
  );
}

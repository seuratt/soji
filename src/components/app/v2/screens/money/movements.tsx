"use client";

import * as React from "react";
import { flushSync } from "react-dom";
import { useRouter, useSearchParams } from "next/navigation";
import { ArrowDownLeft, ArrowUpRight, CheckCircle2, ClipboardCheck, Clock, Copy, Download, Ellipsis, FileUp, Link2, Pencil, Plus, Sheet as SheetIcon, Trash2 } from "lucide-react";
import { List } from "@/components/app/v2/ui/list";
import { Row, RowIcon } from "@/components/app/v2/ui/row";
import { Button } from "@/components/app/v2/ui/button";
import { Segmented } from "@/components/app/v2/ui/segmented";
import { Select } from "@/components/app/v2/ui/select";
import { Menu, MenuContent, MenuItem, MenuSeparator, MenuTrigger } from "@/components/app/v2/ui/menu";
import { Tip } from "@/components/app/v2/ui/tip";
import { useTipProps } from "@/components/app/v2/hooks/tips";
import { EmptyState } from "@/components/app/v2/ui/empty-state";
import { useUndoable } from "@/components/app/v2/hooks/use-undoable";
import { ActionRefused } from "@/components/app/v2/hooks/undoable";
import { linkEntryToWork, markPaid, removeEntry, restoreEntry, undoMarkPaid } from "@/app/actions/app-finance";
import { fmtDate, fmtHours, fmtMoney } from "@/lib/app/format";
import { groupByDay, matchesType, missingFx, movementTone, movementValue, parseMovementType, pendingCount, shiftMonth, type Movement, type MovementType } from "@/lib/app/money-movements";
import type { MovementsData } from "@/lib/app/money-movements-load";
import type { MoneyMovementsCopy } from "@/lib/app/copy-money-v2";
import { EntryDialog, type EntryDialogState } from "./entry-dialog";
import { MovementsImport } from "./movements-import";
import { notifyMoneySaved } from "@/components/app/v2/celebrate/celebrations";
import { useNavigate } from "@/components/app/v2/hooks/use-navigate";

/** CSV export: a file download from a route handler (not a page), through a temporary link. */
const download = (href: string) => {
  const a = document.createElement("a");
  a.href = href;
  a.rel = "noopener";
  document.body.appendChild(a);
  a.click();
  a.remove();
};

const fill = (s: string, v: Record<string, string | number>) => s.replace(/\{(\w+)\}/g, (m, k: string) => (k in v ? String(v[k]) : m));

export type MovementsLabels = {
  /** "novembro", "outubro", "2026" (server-formatted, account locale). */
  thisMonth: string;
  lastMonth: string;
  year: string;
  /** Month name for the empty state of the current period ("novembro de 2026"). */
  periodName: string;
  monthOptions: { value: string; label: string }[];
  /** "12 NOV" per day in the period. */
  days: Record<string, string>;
};

type PeriodChoice = "this" | "last" | "year" | "other";

/**
 * Dinheiro › Movimentos (APP-527, PLANO §6 Dinheiro, prototype "Dinheiro › Movimentos"):
 * - Bar: period (this month · last month · year, or "Outro mês…"), type (Todos · Pagos · Pendentes · Despesas), "+ Movimento"
 *   (secondary: the page primary stays "+ Ganho") and ⋯ (Importar CSV, Colar da folha, Exportar CSV).
 * - List grouped by day (caption "12 NOV"); each row: icon by tone, platform, meta (project · hours · original amount when
 *   converted · pending / "sem câmbio" / closed check), signed value on the right (+ success for income, − for expenses).
 * - ⋯ in hoverActions: Editar, Duplicar, Marcar como pago (pending), Apagar (with Desfazer: removeEntry/restoreEntry,
 *   same id). No `window.confirm`, no bins on the row.
 * - "Conferir N pagamentos pendentes" is the first line when the period has pending income.
 */
export function MoneyMovementsView({
  c,
  locale,
  data,
  labels,
  today,
  canEdit,
  currencies,
  statementHref,
  exportHref,
}: {
  c: MoneyMovementsCopy;
  locale: string;
  data: MovementsData;
  labels: MovementsLabels;
  today: string;
  canEdit: boolean;
  currencies: string[];
  statementHref: string;
  exportHref: string;
}) {
  const router = useRouter();
  const nav = useNavigate();
  const search = useSearchParams();
  const run = useUndoable();
  // QA B1: validated (junk → "all"), never trusted as a MovementType.
  const type = parseMovementType(search?.get("t"));
  const [removed, setRemoved] = React.useState<Record<string, true>>({});
  const [leaving, setLeaving] = React.useState<string | null>(null);
  const [dialog, setDialog] = React.useState<EntryDialogState | null>(null);
  const [importing, setImporting] = React.useState(false);
  // APP-536: first visit to Movimentos → "paste rows from your sheet" on the bar's ⋯ (only where pasting is allowed).
  const pasteTip = useTipProps("paste-sheet", locale, {}, { enabled: canEdit });
  const listRef = React.useRef<HTMLDivElement>(null);

  const go = (patch: Record<string, string | null>, replace = false) => {
    const q = new URLSearchParams(search?.toString() ?? "");
    for (const [k, v] of Object.entries(patch)) {
      if (v === null) q.delete(k);
      else q.set(k, v);
    }
    const url = `?${q.toString()}`;
    if (replace) nav.replace(url, { scroll: false });
    else {
            nav.push(url, { scroll: false });
    }
  };

  const period = data.period;
  const lastMonth = shiftMonth(data.currentMonth, -1);
  const choice: PeriodChoice =
    period.kind === "year" ? "year" : period.value === data.currentMonth ? "this" : period.value === lastMonth ? "last" : "other";
  const onPeriod = (v: PeriodChoice) => {
    if (v === "this") go({ p: null });
    else if (v === "last") go({ p: lastMonth });
    else if (v === "year") go({ p: data.currentMonth.slice(0, 4) });
  };

  const visible = data.rows.filter((r) => !removed[r.id]);
  const shown = visible.filter((r) => matchesType(r, type));
  const days = groupByDay(shown);
  // QA M4: only pending income dated up to today can be checked against a statement.
  const pending = pendingCount(visible.filter((r) => r.date <= today));

  const errorText = (code: string) => (c.errors as Record<string, string>)[code] ?? c.errors.generic;
  const titleOf = (r: Movement) =>
    r.platform || r.project || (r.kind === "EXPENSE" ? (r.category && (c.categories as Record<string, string>)[r.category]) || c.expense : c.income);

  // Focus after a row leaves: the next row, else the previous one, else the type filter.
  const neighbour = (id: string) => {
    const root = listRef.current;
    const all = Array.from(root?.querySelectorAll<HTMLElement>("[data-mov-id]") ?? []);
    const i = all.findIndex((el) => el.dataset.movId === id);
    const pick = (el: HTMLElement | undefined) => el?.querySelector<HTMLElement>(".v2-row-hit") ?? null;
    const target = i >= 0 ? (pick(all[i + 1]) ?? pick(all[i - 1])) : null;
    return () => target ?? document.querySelector<HTMLElement>(".v2-mov-bar [role='radio'][aria-checked='true']");
  };
  const findRow = (id: string) => () => document.querySelector<HTMLElement>(`[data-mov-id="${CSS.escape(id)}"] .v2-row-hit`);
  const animateOut = (id: string) =>
    new Promise<void>((resolve) => {
      setLeaving(id);
      const reduce = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
      window.setTimeout(resolve, reduce ? 0 : 200);
    });

  const onRemove = (row: Movement) => {
    let token: string | undefined;
    const focusAfter = neighbour(row.id);
    void run({
      do: async () => {
        let r: Awaited<ReturnType<typeof removeEntry>>;
        try {
          const res = removeEntry(row.id);
          await animateOut(row.id);
          r = await res;
        } finally {
          setLeaving(null);
        }
        if (!r.ok) throw new ActionRefused(errorText(r.error));
        token = r.undo;
        flushSync(() => setRemoved((m) => ({ ...m, [row.id]: true })));
        focusAfter()?.focus({ preventScroll: true });
        router.refresh();
      },
      undo: async () => {
        if (!token) return;
        const r = await restoreEntry(token);
        if (!r.ok) throw new ActionRefused(r.error === "signed_out" || r.error === "forbidden" ? errorText(r.error) : c.undoChanged);
        setRemoved((m) => {
          const next = { ...m };
          delete next[row.id];
          return next;
        });
        router.refresh();
      },
      message: c.removed,
      errorMessage: c.undoNetwork,
      undoErrorMessage: c.undoNetwork,
      focusAfter,
      focusAfterUndo: findRow(row.id),
    });
  };

  const onMarkPaid = (row: Movement) => {
    let token: string | undefined;
    // A pending entry dated after today becomes paid today (APP-513 rule): it may leave the period on screen (QA I4).
    const movesToToday = row.date > today;
    const leavesView = movesToToday && !today.startsWith(period.value);
    const focusAfter = leavesView ? neighbour(row.id) : findRow(row.id);
    void run({
      do: async () => {
        const r = await markPaid(row.id);
        if (!r.ok) throw new ActionRefused(errorText(r.error));
        token = r.undo;
        notifyMoneySaved(); // APP-535: marking an earning as paid may reach the month's goal
        if (leavesView) flushSync(() => setRemoved((m) => ({ ...m, [row.id]: true })));
        router.refresh();
      },
      undo: async () => {
        if (!token) return;
        const r = await undoMarkPaid(token);
        if (!r.ok) throw new ActionRefused(r.error === "signed_out" || r.error === "forbidden" ? errorText(r.error) : c.undoChanged);
        setRemoved((m) => {
          const next = { ...m };
          delete next[row.id];
          return next;
        });
        router.refresh();
      },
      message: movesToToday ? fill(c.paidMoved, { d: fmtDate(today, "list", locale, { timeZone: "UTC" }) }) : c.paidDone,
      secondaryAction: leavesView ? { label: c.paidMovedSee, onClick: () => go({ p: null }) } : undefined,
      errorMessage: c.undoNetwork,
      undoErrorMessage: c.undoNetwork,
      focusAfter,
      focusAfterUndo: findRow(row.id),
    });
  };

  // APP-539 M1: the v1 one-click "Ligar a …" for an income without a project; Desfazer unlinks it again.
  const onLink = (row: Movement, work: { id: string; title: string }) => {
    void run({
      do: async () => {
        const r = await linkEntryToWork(row.id, work.id);
        if (!r.ok) throw new ActionRefused(errorText(r.error));
        router.refresh();
      },
      undo: async () => {
        const r = await linkEntryToWork(row.id, null);
        if (!r.ok) throw new ActionRefused(errorText(r.error));
        router.refresh();
      },
      message: fill(c.linked, { work: work.title }),
      errorMessage: c.undoNetwork,
      undoErrorMessage: c.undoNetwork,
      focusAfter: findRow(row.id),
    });
  };

  const periodOptions = [
    { value: "this" as const, label: labels.thisMonth },
    { value: "last" as const, label: labels.lastMonth },
    { value: "year" as const, label: labels.year },
  ];
  const typeLabel = (t: MovementType) => c.types[t];

  // QA M6: line 1 = period + "Outro mês…"; line 2 = type + actions ("+ Movimento" stays with the type filter, never alone).
  const bar = (
    <div className="v2-mov-bar">
      <div className="v2-mov-line">
        <Segmented<PeriodChoice> ariaLabel={c.periodLabel} options={periodOptions} value={choice === "other" ? ("" as PeriodChoice) : choice} onChange={onPeriod} size="sm" />
        <Select
          aria-label={c.otherMonth}
          className="v2-mov-month"
          placeholder={c.otherMonthShort}
          value={choice === "other" ? period.value : ""}
          onValueChange={(v) => go({ p: v === data.currentMonth ? null : v })}
          options={labels.monthOptions}
        />
      </div>
      <div className="v2-mov-line v2-mov-line--2">
        <Segmented<MovementType> ariaLabel={c.typeLabel} options={(["all", "paid", "pending", "expense"] as const).map((t) => ({ value: t, label: typeLabel(t) }))} value={type} onChange={(t) => go({ t: t === "all" ? null : t }, true)} size="sm" />
        <div className="v2-mov-actions">
        {canEdit && visible.length > 0 && (
          <Button variant="secondary" size="sm" className="v2-mov-add" onClick={() => setDialog({ mode: "new" })}>
            <Plus aria-hidden />
            {c.add}
          </Button>
        )}
        <Menu>
          <Tip {...pasteTip} side="bottom" align="end">
            <MenuTrigger asChild>
              <Button variant="icon" aria-label={c.more}>
                <Ellipsis aria-hidden />
              </Button>
            </MenuTrigger>
          </Tip>
          <MenuContent>
            {canEdit && (
              <MenuItem icon={<Plus />} className="v2-mov-add-item" onSelect={() => setDialog({ mode: "new" })}>
                {c.add}
              </MenuItem>
            )}
            {canEdit && (
              <MenuItem icon={<FileUp />} onSelect={() => setImporting(true)}>
                {c.importCsv}
              </MenuItem>
            )}
            {canEdit && (
              <MenuItem icon={<SheetIcon />} onSelect={() => { nav.push(statementHref); }}>
                {c.paste}
              </MenuItem>
            )}
            {/* QA M5: this period (with the type filter) by default, or everything. */}
            <MenuItem icon={<Download />} onSelect={() => download(`${exportHref}?p=${encodeURIComponent(period.value)}${type !== "all" ? `&t=${type}` : ""}`)}>
              {c.exportPeriod}
            </MenuItem>
            <MenuItem icon={<Download />} onSelect={() => download(exportHref)}>
              {c.exportAll}
            </MenuItem>
          </MenuContent>
        </Menu>
        </div>
      </div>
    </div>
  );

  const emptyPeriod = visible.length === 0;
  const periodTitle = period.kind === "year" ? fill(c.emptyTitleYear, { year: period.value }) : fill(c.emptyTitle, { month: labels.periodName });

  return (
    <div className="v2-mov" ref={listRef}>
      {bar}
      {!canEdit && <p className="v2-meta text-v2-fg-2">{c.readOnly}</p>}
      {emptyPeriod ? (
        <EmptyState
          illustration="money"
          title={periodTitle}
          body={c.emptyBody}
          primary={canEdit ? { label: c.form.titleNew, onClick: () => setDialog({ mode: "new" }) } : undefined}
        />
      ) : shown.length === 0 ? (
        <EmptyState
          title={fill(c.emptyType, { type: typeLabel(type).toLowerCase() })}
          secondary={{ label: c.showAll, onClick: () => go({ t: null }, true) }}
        />
      ) : (
        <div className="v2-mov-days" aria-label={c.listLabel} role="region">
          {pending > 0 && (type === "all" || type === "pending") && (
            <List className="v2-mov-pending">
              <Row
                href={statementHref}
                leading={<RowIcon icon={<ClipboardCheck />} tone="brand" />}
                title={pending === 1 ? c.pendingCheckOne : fill(c.pendingCheck, { n: pending })}
                meta={c.pendingCheckMeta}
                chevron
              />
            </List>
          )}
          {/* One frame for the period; each day is a caption header inside it (no stack of one-row frames). */}
          <List className="v2-mov-list">
            {days.map((d) => (
              <React.Fragment key={d.date}>
                <h3 className="v2-caption v2-mov-day-h">{labels.days[d.date] ?? d.date}</h3>
                {d.rows.map((r) => (
                  <MovementRow
                    key={r.id}
                    row={r}
                    c={c}
                    locale={locale}
                    base={data.base}
                    title={titleOf(r)}
                    canEdit={canEdit}
                    leaving={leaving === r.id}
                    onEdit={() => setDialog({ mode: "edit", row: r })}
                    onDuplicate={() => setDialog({ mode: "copy", row: r })}
                    onMarkPaid={() => onMarkPaid(r)}
                    onRemove={() => onRemove(r)}
                    suggestion={data.suggestions?.[r.id]}
                    onLink={(w) => onLink(r, w)}
                  />
                ))}
              </React.Fragment>
            ))}
          </List>
        </div>
      )}
      {dialog && (
        <EntryDialog
          state={dialog}
          c={c}
          locale={locale}
          today={today}
          base={data.base}
          currencies={currencies}
          platforms={data.platforms}
          works={data.works}
          onClose={() => setDialog(null)}
          onSaved={(date) => {
            // A transaction saved outside the period on screen: open its month, so it is not "lost".
            if (date.startsWith(period.value)) router.refresh();
            else go({ p: date.slice(0, 7) === data.currentMonth ? null : date.slice(0, 7) });
          }}
        />
      )}
      {importing && <MovementsImport c={c} locale={locale} today={today} currencies={currencies} base={data.base} onClose={() => setImporting(false)} onDone={() => router.refresh()} />}
    </div>
  );
}

function MovementRow({
  row,
  c,
  locale,
  base,
  title,
  canEdit,
  leaving,
  onEdit,
  onDuplicate,
  onMarkPaid,
  onRemove,
  suggestion,
  onLink,
}: {
  row: Movement;
  c: MoneyMovementsCopy;
  locale: string;
  base: string;
  title: string;
  canEdit: boolean;
  leaving: boolean;
  onEdit: () => void;
  onDuplicate: () => void;
  onMarkPaid: () => void;
  onRemove: () => void;
  suggestion?: { id: string; title: string };
  onLink: (work: { id: string; title: string }) => void;
}) {
  const tone = movementTone(row);
  const value = movementValue(row, base);
  const icon =
    tone === "in" ? <RowIcon icon={<ArrowDownLeft />} tone="ok" /> : tone === "pending" ? <RowIcon icon={<Clock />} tone="warn" /> : <RowIcon icon={<ArrowUpRight />} />;
  const meta: React.ReactNode[] = [];
  if (row.project && row.project !== title) meta.push(row.project);
  if (row.hours != null && row.hours > 0) meta.push(fill(c.hoursMeta, { h: fmtHours(Math.round(row.hours * 60), locale) }));
  if (value.converted && row.currency !== base) meta.push(fmtMoney(row.amountCents, row.currency, locale));
  if (tone === "pending") meta.push(<span key="p" className="text-v2-warn">{c.pending}</span>);
  if (missingFx(row))
    meta.push(
      <span key="fx" className="text-v2-warn" title={c.noFxHint}>
        {c.noFx}
      </span>,
    );
  if (row.locked) meta.push(c.locked);
  const editable = canEdit && !row.locked;
  const amount = (
    <span className={`v2-label v2-mov-amount v2-mov-amount--${tone}`}>
      {fmtMoney(value.cents, value.currency, locale, { sign: true })}
      {!value.converted && <span className="sr-only"> ({c.noFx})</span>}
    </span>
  );

  return (
    <Row
      data-mov-id={row.id}
      className={leaving ? "v2-removing" : undefined}
      leading={icon}
      title={title}
      meta={meta}
      onClick={editable ? onEdit : undefined}
      trailing={amount}
      hoverActions={
        canEdit ? (
          <Menu>
            <MenuTrigger asChild>
              <Button variant="icon" aria-label={fill(c.rowMenu, { t: title })}>
                <Ellipsis aria-hidden />
              </Button>
            </MenuTrigger>
            <MenuContent>
              {editable && (
                <MenuItem icon={<Pencil />} onSelect={onEdit}>
                  {c.edit}
                </MenuItem>
              )}
              <MenuItem icon={<Copy />} onSelect={onDuplicate}>
                {c.duplicate}
              </MenuItem>
              {row.kind === "INCOME" && row.status === "PENDING" && (
                <MenuItem icon={<CheckCircle2 />} onSelect={onMarkPaid}>
                  {c.markPaid}
                </MenuItem>
              )}
              {editable && row.kind === "INCOME" && !row.workId && suggestion && (
                <MenuItem icon={<Link2 />} onSelect={() => onLink(suggestion)}>
                  {fill(c.linkTo, { work: suggestion.title })}
                </MenuItem>
              )}
              {editable && (
                <>
                  <MenuSeparator />
                  <MenuItem danger icon={<Trash2 />} onSelect={onRemove}>
                    {c.remove}
                  </MenuItem>
                </>
              )}
            </MenuContent>
          </Menu>
        ) : undefined
      }
    />
  );
}

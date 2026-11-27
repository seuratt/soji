"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Panel } from "@/components/app/v2/ui/panel";
import { Section } from "@/components/app/v2/ui/section";
import { List } from "@/components/app/v2/ui/list";
import { Row } from "@/components/app/v2/ui/row";
import { Button } from "@/components/app/v2/ui/button";
import { EmptyState } from "@/components/app/v2/ui/empty-state";
import { BarChart, barChartSummary } from "@/components/app/v2/ui/bar-chart";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/app/v2/ui/dialog";
import { Field, Input } from "@/components/app/v2/ui/field";
import { toast } from "@/components/app/v2/ui/toast";
import { useCountUp } from "@/components/app/v2/hooks/use-count-up";
import { useCapture } from "@/components/app/v2/capture/capture-provider";
import { setGoal } from "@/app/actions/app-finance";
import { fmtHours, fmtMoney } from "@/lib/app/format";
import { REAL_HOURLY_HELP, REAL_HOURLY_MISSING_FX } from "@/lib/app/money";
import type { MoneySummary } from "@/lib/app/money-summary";
import type { SummaryHourly } from "@/lib/app/money-summary-load";
import type { MoneySummaryCopy } from "@/lib/app/copy-money-v2";

export type MoneySummaryData = {
  summary: MoneySummary;
  hourly: SummaryHourly[];
  hasRecords: boolean;
  /** Formatted on the server in the account's locale: "novembro", the bar labels ("set") and the first month ("setembro"). */
  monthName: string;
  barLabels: Record<string, string>;
  firstMonthName: string | null;
};

const fill = (s: string, v: Record<string, string>) => s.replace(/\{(\w+)\}/g, (m, k: string) => v[k] ?? m);

/**
 * Dinheiro › Resumo (APP-526, PLANO §6 Dinheiro, prototype "Dinheiro › Resumo"): one main number (paid income of the month, in
 * the base currency), pending, hours and real €/h in one line, the goal in one sentence, a small chart of the last months and
 * the real €/h per platform (same rows as Plataformas, APP-524). An account with no records sees one empty state, never empty
 * charts. Numbers are on their final value at first paint and only animate when they change.
 */
export function MoneySummaryView({
  data,
  c,
  locale,
  canEdit,
  platformsHref,
  statementHref,
  openGoal,
}: {
  data: MoneySummaryData;
  c: MoneySummaryCopy;
  locale: string;
  canEdit: boolean;
  platformsHref: string;
  statementHref: string;
  openGoal?: boolean;
}) {
  const { summary: s, hourly } = data;
  const { openCapture } = useCapture();
  // `/finance?goal=1` (Hoje › "Definir meta") opens the goal once (needs records and edit rights).
  const [goalOpen, setGoalOpen] = React.useState(() => Boolean(openGoal && canEdit && data.hasRecords));
  const money = React.useCallback((cents: number) => fmtMoney(cents, s.base, locale), [s.base, locale]);
  const figure = useCountUp(s.paidCents, { format: money });

  // Drop the parameter so a reload does not reopen the goal.
  React.useEffect(() => {
    if (!openGoal) return;
    const url = new URL(window.location.href);
    if (!url.searchParams.has("goal")) return;
    url.searchParams.delete("goal");
    window.history.replaceState(window.history.state, "", url.pathname + url.search + url.hash);
  }, [openGoal]);

  if (!data.hasRecords) {
    return (
      <EmptyState
        illustration="money"
        title={c.emptyTitle}
        body={c.emptyBody}
        primary={canEdit ? { label: c.emptyAdd, onClick: () => openCapture("ganho") } : undefined}
        secondary={canEdit ? { label: c.emptyPaste, href: statementHref, variant: "ghost" } : undefined}
      />
    );
  }

  const rate =
    s.perHourCents != null ? (
      <span title={REAL_HOURLY_HELP[locale] ?? REAL_HOURLY_HELP.en}>
        <b className="num">{money(s.perHourCents)}</b>
        {c.perHour}
      </span>
    ) : (
      <span title={s.perHourReason === "missing_fx" ? (REAL_HOURLY_MISSING_FX[locale] ?? REAL_HOURLY_MISSING_FX.en) : (REAL_HOURLY_HELP[locale] ?? REAL_HOURLY_HELP.en)}>
        <b className="num">{c.noRate}</b>
        {c.perHour}
      </span>
    );

  const bars = s.bars.map((b) => ({ key: b.month, label: data.barLabels[b.month] ?? b.month, value: b.paidCents, valueText: money(b.paidCents), current: b.current }));

  return (
    <>
      <div className="v2-msum-hero" data-single={bars.length ? undefined : ""}>
        <Panel>
          <div className="v2-meta">{fill(c.received, { month: data.monthName })}</div>
          <div className="v2-money v2-msum-figure">{figure}</div>
          <p className="v2-meta v2-msum-facts">
            <span>
              <b className="num">{money(s.pendingCents)}</b> {c.pending}
            </span>
            <span>
              <b className="num">{fmtHours(s.minutes, locale)}</b> {c.hours}
            </span>
            {rate}
          </p>
          {s.goal ? (
            <div className="v2-msum-goal">
              <div className="v2-meta v2-msum-goal-head">
                <span>
                  {fill(c.goalLine, { month: data.monthName })
                    .split("{goal}")
                    .flatMap((part, i, arr) => (i < arr.length - 1 ? [part, <b key={i} className="num">{money(s.goal!.targetCents)}</b>] : [part]))}
                </span>
                {canEdit && (
                  <Button variant="link" size="sm" onClick={() => setGoalOpen(true)}>
                    {c.goalEdit}
                  </Button>
                )}
              </div>
              <span className="v2-msum-bar" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.min(100, s.goal.pct)} aria-label={fill(c.goalPct, { p: String(s.goal.pct) })}>
                <i style={{ transform: `scaleX(${Math.min(100, s.goal.pct) / 100})` }} />
              </span>
              <p className="v2-caption v2-msum-pace">
                {s.goal.state === "done"
                  ? c.goalDone
                  : s.goal.perWorkdayCents != null
                    ? fill(c.goalLeft, { left: money(s.goal.leftCents), perDay: money(s.goal.perWorkdayCents) })
                    : fill(c.goalLeftShort, { left: money(s.goal.leftCents) })}
              </p>
            </div>
          ) : canEdit ? (
            <div className="v2-msum-nogoal">
              <span className="v2-meta">{c.goalNone}</span>
              <Button variant="secondary" size="sm" onClick={() => setGoalOpen(true)}>
                {c.goalSet}
              </Button>
            </div>
          ) : null}
          {/* Fewer than 2 months with data: no chart panel (an empty frame), just this line in the main panel. */}
          {!bars.length && <p className="v2-caption v2-msum-foot">{c.monthsOne}</p>}
        </Panel>
        {bars.length > 0 && (
          <Panel>
            <div className="v2-meta">{c.months}</div>
            <BarChart items={bars} ariaLabel={barChartSummary(c.monthsChart, bars)} />
            {s.monthsWithData < 12 && data.firstMonthName && <p className="v2-caption v2-msum-help">{fill(c.monthsSince, { month: data.firstMonthName })}</p>}
          </Panel>
        )}
      </div>

      <Section
        title={c.hourlyTitle}
        action={
          <Button variant="link" asChild>
            <Link href={platformsHref}>{c.hourlyPlatforms}</Link>
          </Button>
        }
      >
        {hourly.length ? (
          <>
            <List>
              {hourly.map((h) => (
                <Row
                  key={h.key}
                  title={h.name}
                  meta={[
                    <span key="h" className="num">{fill(c.hourlyMeta, { h: fmtHours(h.minutes, locale) })}</span>,
                    ...(h.rateCents != null ? [<span key="r" className="num">{fill(c.hourlyRate, { rate: `${fmtMoney(h.rateCents, h.currency, locale)}/h` })}</span>] : []),
                  ]}
                  trailing={
                    <span
                      className="v2-label num v2-msum-rate"
                      title={h.perHourCents == null && h.perHourReason === "missing_fx" ? (REAL_HOURLY_MISSING_FX[locale] ?? REAL_HOURLY_MISSING_FX.en) : undefined}
                    >
                      {h.perHourCents != null ? `${money(h.perHourCents)}/h` : c.noRate}
                    </span>
                  }
                />
              ))}
            </List>
            <p className="v2-caption v2-msum-help">{REAL_HOURLY_HELP[locale] ?? REAL_HOURLY_HELP.en}</p>
          </>
        ) : (
          <p className="v2-meta">{c.hourlyEmpty}</p>
        )}
      </Section>

      {canEdit && (
        <GoalDialog
          open={goalOpen}
          onOpenChange={setGoalOpen}
          month={s.month}
          monthName={data.monthName}
          currency={s.base}
          currentCents={s.goal?.targetCents ?? null}
          c={c}
        />
      )}
    </>
  );
}

function GoalDialog({
  open,
  onOpenChange,
  month,
  monthName,
  currency,
  currentCents,
  c,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  month: string;
  monthName: string;
  currency: string;
  currentCents: number | null;
  c: MoneySummaryCopy;
}) {
  const router = useRouter();
  const [pending, setPending] = React.useState<"save" | "remove" | null>(null);
  const [error, setError] = React.useState<string | null>(null);

  const change = (o: boolean) => {
    if (!o) setError(null);
    onOpenChange(o);
  };

  async function save(amount: number, kind: "save" | "remove") {
    if (!(amount >= 0 && amount <= 10_000_000) || Number.isNaN(amount)) return setError(c.goalErrors.invalid);
    setPending(kind);
    let r: Awaited<ReturnType<typeof setGoal>>;
    try {
      r = await setGoal(month, amount);
    } catch {
      setPending(null);
      return setError(c.goalErrors.generic);
    }
    setPending(null);
    if (!r.ok) return setError(r.error === "invalid" ? c.goalErrors.invalid : c.goalErrors.generic);
    change(false);
    toast.success(amount === 0 ? c.goalRemoved : c.goalSaved);
    router.refresh();
  }

  function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const raw = String(new FormData(e.currentTarget).get("amount") ?? "").trim().replace(/\s/g, "").replace(",", ".");
    void save(raw === "" ? NaN : Number(raw), "save");
  }

  return (
    <Dialog open={open} onOpenChange={change}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{fill(c.goalDialogTitle, { month: monthName })}</DialogTitle>
          <DialogDescription>{c.goalHint}</DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} noValidate>
          <Field label={fill(c.goalAmount, { currency })} error={error}>
            <Input name="amount" inputMode="decimal" autoComplete="off" defaultValue={currentCents != null ? String(currentCents / 100).replace(".", ",") : ""} data-v2-autofocus />
          </Field>
          <DialogFooter>
            <Button type="submit" size="lg" block loading={pending === "save"} disabled={pending === "remove"}>
              {c.goalSave}
            </Button>
            {currentCents != null && (
              <Button type="button" variant="ghost" block loading={pending === "remove"} disabled={pending === "save"} onClick={() => void save(0, "remove")}>
                {c.goalRemove}
              </Button>
            )}
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

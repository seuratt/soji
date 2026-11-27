"use client";

import { useMemo, useState, useTransition, useEffect } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Bar, BarChart, CartesianGrid, XAxis, YAxis } from "recharts";
import { Check, Download, FileUp, Info, Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from "@/components/ui/chart";
import { cn } from "@/lib/utils";
import { CardShell } from "./card-shell";
import { BalanceTile, FxChart, ThinBars } from "./money";
import { GoalRing } from "./goal-ring";
import { TopBanner } from "./top-banner";
import { Pill } from "./states";
import { parsePositive, parseUserNumber } from "@/lib/app/numbers";
import {
  addEntry,
  linkEntryToWork,
  deleteEntry,
  importEntries,
  markPaid,
  setFinanceCurrency,
  setGoal,
  type EntryInput,
  type FinResult,
} from "@/app/actions/app-finance";
import { formatMoney, intlLocale, REAL_HOURLY_HELP, REAL_HOURLY_MISSING_FX } from "@/lib/app/money";
import { parseAmount, parseCsv, parseDate } from "@/lib/app/csv-parse";
import type { FINANCE_COPY } from "@/lib/app/copy-finance";
import type { WORK_COPY } from "@/lib/app/copy-work";
import { incomeFrom } from "@/lib/app/work";

type C = (typeof FINANCE_COPY)["en"];
export type FinRow = {
  id: string;
  kind: "INCOME" | "EXPENSE";
  date: string;
  platform: string | null;
  project: string | null;
  category: string | null;
  amountCents: number;
  currency: string;
  amountBaseCents: number | null;
  hours: number | null;
  status: "PAID" | "PENDING";
  workId?: string | null;
};
/** Works the person can tie an income to (spec 2026-11-12 §5), and what came from each this month. */
export type FinWork = { id: string; title: string; company: string | null; payType: string; rateCents: number | null; currency: string; status: string };
export type FinWorkProps = {
  works: FinWork[];
  wc: (typeof WORK_COPY)["en"]["finance"];
  byWork: { id: string | null; title: string; cents: number }[];
  /** entry id → suggested work, for older incomes written by hand. */
  suggestions: Record<string, { id: string; title: string }>;
  /** ?add=income&work=… from the "My work" page. */
  openWith: string | null;
  openIncome: boolean;
};
type Summary = {
  totals: { paid: number; pending: number; expenses: number; net: number };
  balances: { currency: string; cents: number; platforms: number }[];
  hourly: { platform: string; perHourCents: number | null; reason?: string | null; hours: number }[];
  monthly: {
    month: string;
    paid: number;
    pending: number;
    expenses: number;
    net: number;
  }[];
  goalCents: number | null;
  projectionCents: number;
  /** Council 2026-11-18: on track / left per day (null without a goal). */
  pace: { state: "done" | "onTrack" | "behind"; projectionCents: number; leftCents: number; daysLeft: number; perDayCents: number } | null;
};

const sel = "h-10 w-full rounded-md border bg-card px-2 text-sm";

export function FinanceBoard({
  c,
  locale,
  month,
  months,
  base,
  currencies,
  rows,
  s,
  fx,
  canEdit,
  monthHref,
  exportHref,
  work,
  openGoal = false,
  embedded = false,
}: {
  c: C;
  locale: string;
  month: string;
  months: { key: string; label: string }[];
  base: string;
  currencies: string[];
  rows: FinRow[];
  s: Summary;
  fx: {
    pair: string;
    points: { date: string; rate: number }[];
    date: string | null;
  } | null;
  canEdit: boolean;
  /** Base URL of this page with a trailing "?m="; the month is appended. */
  monthHref: string;
  exportHref: string;
  work?: FinWorkProps;
  /** APP-521: `?goal=1` (from Hoje's "Definir meta") opens the goal dialog once, when the plan can edit. */
  openGoal?: boolean;
  /** APP-525: rendered inside the v2 Dinheiro page, which owns the h1 and the single primary ("+ Ganho"). */
  embedded?: boolean;
}) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [form, setForm] = useState<"INCOME" | "EXPENSE" | null>(work?.openIncome && canEdit ? "INCOME" : null);
  const [csvOpen, setCsvOpen] = useState(false);
  // Opened from "My work" (?add=income&work=…): drop those params so a reload does not open the form again.
  useEffect(() => {
    if (!work?.openIncome) return;
    const u = new URL(window.location.href);
    u.searchParams.delete("add");
    u.searchParams.delete("work");
    window.history.replaceState(null, "", u.toString());
  }, [work?.openIncome]);
  const [goalOpen, setGoalOpen] = useState(openGoal && canEdit);
  // Drop ?goal=1 so a reload does not open the dialog again.
  useEffect(() => {
    if (!openGoal) return;
    const u = new URL(window.location.href);
    u.searchParams.delete("goal");
    window.history.replaceState(null, "", u.toString());
  }, [openGoal]);
  const m = (cents: number, cur = base) => formatMoney(cents, cur, locale);
  const monthLabel = months.find((x) => x.key === month)?.label ?? month;
  const run = (p: Promise<FinResult>, msg?: string) =>
    new Promise<boolean>((resolve) =>
      start(async () => {
        const r = await p;
        if (r.ok) {
          toast.success(msg ?? c.saved);
          router.refresh();
        } else toast.error(c.errors[r.error]);
        resolve(r.ok);
      }),
    );

  const tabs = [
    {
      key: "paid",
      label: c.tx.paid,
      items: rows.filter((r) => r.kind === "INCOME" && r.status === "PAID"),
    },
    {
      key: "pending",
      label: c.tx.pending,
      items: rows.filter((r) => r.kind === "INCOME" && r.status === "PENDING"),
    },
    {
      key: "exp",
      label: c.tx.expenses,
      items: rows.filter((r) => r.kind === "EXPENSE"),
    },
  ];
  const [tab, setTab] = useState("paid");
  const current = tabs.find((t) => t.key === tab)!;
  const goalPct = s.goalCents
    ? Math.round((s.totals.paid / s.goalCents) * 100)
    : 0;
  // UI audit L-22: readable month names, and new accounts do not see seven empty months.
  const firstWithData = Math.max(
    0,
    s.monthly.findIndex((x) => x.paid || x.expenses) - 2,
  );
  const monthFmt = new Intl.DateTimeFormat(intlLocale(locale), {
    month: "short",
  });
  const chartMonths = s.monthly
    .slice(Math.min(firstWithData, Math.max(0, s.monthly.length - 3)))
    .map((x) => ({
      month: monthFmt.format(new Date(`${x.month}-15T12:00:00Z`)),
      paid: x.paid / 100,
      expenses: x.expenses / 100,
    }));
  const chartConfig = {
    paid: { label: c.reports.income, color: "var(--chart-1)" },
    expenses: { label: c.reports.expenses, color: "var(--chart-3)" },
  } satisfies ChartConfig;

  return (
    <div className="flex flex-col gap-5">
      {!canEdit && <TopBanner tone="warning">{c.readOnly}</TopBanner>}
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          {!embedded && <h1 className="text-2xl font-semibold tracking-tight">{c.title}</h1>}
          <p className="text-muted-foreground tabular-nums">
            {c.totalLine
              .replace("{month}", monthLabel)
              .replace("{paid}", m(s.totals.paid))
              .replace("{pending}", m(s.totals.pending))}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <select
            aria-label={c.month}
            className="h-9 rounded-lg border bg-card px-2 text-sm"
            value={month}
            onChange={(e) => router.push(`${monthHref}${e.target.value}`)}
          >
            {months.map((x) => (
              <option key={x.key} value={x.key}>
                {x.label}
              </option>
            ))}
          </select>
          <Button variant="outline" size="sm" className="h-9" asChild>
            <a href={exportHref}>
              <Download /> {c.export}
            </a>
          </Button>
          {canEdit && (
            <>
              <Button
                variant="outline"
                size="sm"
                className="h-9"
                onClick={() => setCsvOpen(true)}
              >
                <FileUp /> {c.importCsv}
              </Button>
              <Button
                variant="outline"
                size="sm"
                className="h-9"
                onClick={() => setForm("EXPENSE")}
              >
                <Plus /> {c.addExpense}
              </Button>
              {!embedded && (
                <Button
                  size="sm"
                  className="h-9 bg-brand-button text-white hover:bg-brand-button/90"
                  onClick={() => setForm("INCOME")}
                >
                  <Plus /> {c.addIncome}
                </Button>
              )}
            </>
          )}
        </div>
      </div>

      {s.balances.length > 0 && (
        <div className="grid grid-cols-[repeat(auto-fit,minmax(220px,1fr))] gap-4">
          {s.balances.slice(0, 3).map((b) => (
            <BalanceTile
              key={b.currency}
              cents={b.cents}
              currency={b.currency}
              locale={locale}
              caption={c.balances.caption
                .replace("{cur}", b.currency)
                .replace("{n}", String(b.platforms))}
            />
          ))}
        </div>
      )}

      {/* UI audit L-08/L-15: the right column only from 1280 px, and the 12-month chart sits under the entries (no empty left side). */}
      <div className="grid items-start gap-4 xl:grid-cols-12">
        <div className="grid min-w-0 gap-4 xl:col-span-8">
          <CardShell
            title={c.tx.title}
            subtitle={c.tx.sub}
            bodyClassName="p-0"
            action={
              canEdit && (
                <label className="flex items-center gap-1.5 text-xs text-muted-foreground">
                  {c.baseCurrency}
                  <select
                    className="h-8 rounded-lg border bg-card px-1.5 text-xs"
                    value={base}
                    disabled={pending}
                    onChange={(e) => run(setFinanceCurrency(e.target.value))}
                  >
                    {currencies.map((x) => (
                      <option key={x}>{x}</option>
                    ))}
                  </select>
                </label>
              )
            }
          >
            <div className="flex gap-5 border-b px-5" role="tablist">
              {tabs.map((t) => (
                <button
                  key={t.key}
                  type="button"
                  role="tab"
                  aria-selected={tab === t.key}
                  onClick={() => setTab(t.key)}
                  className={cn(
                    "-mb-px border-b-2 border-transparent py-3 text-muted-foreground",
                    tab === t.key &&
                      "border-foreground font-medium text-foreground",
                  )}
                >
                  {t.label}{" "}
                  <span className="text-xs tabular-nums">
                    · {t.items.length}
                  </span>
                </button>
              ))}
            </div>
            <ul className="divide-y">
              {current.items.map((r) => (
                <li
                  key={r.id}
                  className="grid grid-cols-[minmax(0,1fr)_auto_auto] items-center gap-3 px-5 py-3.5 sm:grid-cols-[88px_minmax(0,1fr)_auto_auto]"
                >
                  <span className="hidden text-xs text-muted-foreground tabular-nums sm:block">
                    {r.date}
                  </span>
                  <div className="min-w-0">
                    <p className="truncate font-medium">
                      {r.kind === "EXPENSE"
                        ? c.form.categories[
                            (r.category ??
                              "other") as keyof C["form"]["categories"]
                          ]
                        : r.platform || "—"}
                    </p>
                    <p className="truncate text-xs text-muted-foreground">
                      <span className="sm:hidden">{r.date} · </span>
                      {[
                        r.project,
                        r.kind === "EXPENSE" ? r.platform : null,
                        r.hours
                          ? c.tx.hours.replace("{h}", String(r.hours))
                          : null,
                        r.currency !== base
                          ? m(r.amountCents, r.currency)
                          : null,
                      ]
                        .filter(Boolean)
                        .join(" · ")}
                    </p>
                    {r.amountBaseCents == null && (
                      <p className="text-xs text-warning">{c.tx.noRate}</p>
                    )}
                    {canEdit && work && r.kind === "INCOME" && !r.workId && work.suggestions[r.id] && (
                      <p className="mt-1 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                        {work.wc.linkAsk.replace("{work}", work.suggestions[r.id]!.title)}
                        <Button size="sm" variant="outline" className="h-7 px-2 text-xs" disabled={pending} onClick={() => run(linkEntryToWork(r.id, work.suggestions[r.id]!.id), work.wc.linked)}>
                          {work.wc.link}
                        </Button>
                      </p>
                    )}
                  </div>
                  <span
                    className={cn(
                      "font-medium tabular-nums",
                      r.kind === "INCOME" && "text-success",
                    )}
                  >
                    {formatMoney(
                      r.kind === "INCOME"
                        ? (r.amountBaseCents ?? r.amountCents)
                        : -(r.amountBaseCents ?? r.amountCents),
                      r.amountBaseCents == null ? r.currency : base,
                      locale,
                      { sign: true },
                    )}
                  </span>
                  {canEdit && (
                    <span className="flex justify-end gap-1">
                      {r.status === "PENDING" && (
                        <Button
                          size="icon"
                          variant="ghost"
                          className="size-8"
                          aria-label={c.tx.markPaid}
                          disabled={pending}
                          onClick={() => run(markPaid(r.id))}
                        >
                          <Check />
                        </Button>
                      )}
                      <Button
                        size="icon"
                        variant="ghost"
                        className="size-8 text-destructive"
                        aria-label={c.tx.remove}
                        disabled={pending}
                        onClick={() =>
                          window.confirm(c.tx.removeConfirm) &&
                          run(deleteEntry(r.id))
                        }
                      >
                        <Trash2 />
                      </Button>
                    </span>
                  )}
                </li>
              ))}
              {!current.items.length && (
                <li className="px-5 py-8 text-center text-sm text-muted-foreground">
                  {c.tx.empty}
                </li>
              )}
            </ul>
          </CardShell>
          {/* Audit 2026-11-25: a new account sees no empty 12-month chart. */}
          {s.monthly.some((x) => x.paid || x.expenses) && (
          <CardShell title={c.reports.title} subtitle={c.reports.sub}>
            <ChartContainer
              config={chartConfig}
              className="aspect-auto h-56 w-full"
            >
              <BarChart data={chartMonths} accessibilityLayer>
                <CartesianGrid vertical={false} />
                <XAxis dataKey="month" tickLine={false} axisLine={false} />
                <YAxis width={44} tickLine={false} axisLine={false} />
                <ChartTooltip content={<ChartTooltipContent />} />
                <Bar dataKey="paid" fill="var(--color-paid)" radius={4} />
                <Bar
                  dataKey="expenses"
                  fill="var(--color-expenses)"
                  radius={4}
                />
              </BarChart>
            </ChartContainer>
            <table className="sr-only">
              <caption>{c.reports.title}</caption>
              <thead>
                <tr>
                  <th>{c.reports.monthCol}</th>
                  <th>{c.reports.income}</th>
                  <th>{c.reports.expenses}</th>
                  <th>{c.reports.net}</th>
                </tr>
              </thead>
              <tbody>
                {s.monthly.map((x) => (
                  <tr key={x.month}>
                    <td>{x.month}</td>
                    <td>{m(x.paid)}</td>
                    <td>{m(x.expenses)}</td>
                    <td>{m(x.net)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </CardShell>
          )}
        </div>

        <div className="grid gap-4 xl:col-span-4">
          <CardShell
            title={c.goal.title.replace("{month}", monthLabel)}
            action={
              canEdit && (
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => setGoalOpen(true)}
                >
                  {c.goal.edit}
                </Button>
              )
            }
          >
            {s.goalCents ? (
              <div className="flex items-center gap-3.5">
                <GoalRing percent={goalPct} label={`${goalPct}%`} />
                <p className="text-sm text-muted-foreground">
                  {c.goal.text
                    .replace("{done}", m(s.totals.paid))
                    .replace("{goal}", m(s.goalCents))}{" "}
                  {(() => {
                    // Council 2026-11-18 (Sutherland): the pace as a decision, not an alarm.
                    const p = s.pace;
                    if (!p) return c.goal.pace.replace("{proj}", m(s.projectionCents));
                    return p.state === "done" ? c.goal.done : p.state === "onTrack" ? `${c.goal.onTrack} ${c.goal.pace.replace("{proj}", m(p.projectionCents))}` : c.goal.behind.replace("{left}", m(p.leftCents)).replace("{perDay}", m(p.perDayCents)).replace("{days}", String(p.daysLeft));
                  })()}
                </p>
              </div>
            ) : (
              <p className="text-sm text-muted-foreground">{c.goal.none}</p>
            )}
          </CardShell>
          {/* Audit 2026-11-25: the exchange rate only matters once there is money in another currency. */}
          {fx && fx.points.length > 1 && s.balances.some((b) => b.currency !== base) && (
            <CardShell
              title={c.fx.title}
              subtitle={
                fx.date ? c.fx.source.replace("{date}", fx.date) : undefined
              }
            >
              <FxChart
                points={fx.points}
                base={fx.pair.split("/")[0]!}
                quote={fx.pair.split("/")[1]!}
                locale={locale}
                rateLabel="·"
                initialRange="30"
                ranges={[
                  { key: "7", label: "7D", days: 7 },
                  { key: "30", label: "30D", days: 22 },
                  { key: "90", label: "90D", days: 66 },
                ]}
              />
            </CardShell>
          )}
          <CardShell title={c.hourly.title} bodyClassName="p-0">
            {s.hourly.length ? (
              <ul className="divide-y">
                {s.hourly.map((h) => (
                  <li
                    key={h.platform}
                    className="flex items-center justify-between px-5 py-3 text-sm"
                  >
                    <span className="truncate">{h.platform}</span>
                    <b className="tabular-nums" title={h.perHourCents == null ? (REAL_HOURLY_MISSING_FX[locale] ?? REAL_HOURLY_MISSING_FX.en) : (REAL_HOURLY_HELP[locale] ?? REAL_HOURLY_HELP.en)}>{h.perHourCents == null ? "—" : m(h.perHourCents)}</b>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="px-5 py-4 text-sm text-muted-foreground">
                {c.hourly.none}
              </p>
            )}
          </CardShell>
          {work && work.byWork.length > 0 && (
            <CardShell title={work.wc.byWork} bodyClassName="p-0">
              <ul className="divide-y">
                {work.byWork.map((b) => (
                  <li key={b.id ?? "none"} className="flex items-center justify-between gap-3 px-5 py-3 text-sm">
                    <span className="truncate">{b.title}</span>
                    <b className="tabular-nums">{m(b.cents)}</b>
                  </li>
                ))}
              </ul>
            </CardShell>
          )}
          <CardShell title={c.split.title}>
            <ThinBars
              paidCents={s.totals.paid}
              pendingCents={s.totals.pending}
              currency={base}
              locale={locale}
              labels={{
                paid: c.split.paid,
                pending: c.split.pending,
                total: c.split.total,
              }}
            />
          </CardShell>
        </div>
      </div>

      <p className="flex items-start gap-2 text-xs text-muted-foreground">
        <Info className="mt-0.5 size-3.5 shrink-0" aria-hidden /> {c.disclaimer}
      </p>

      {form && (
        <EntryDialog
          kind={form}
          c={c}
          locale={locale}
          base={base}
          currencies={currencies}
          pending={pending}
          onClose={() => setForm(null)}
          onSave={(i) => run(addEntry(i))}
          works={form === "INCOME" ? work : undefined}
        />
      )}
      {goalOpen && (
        <GoalDialog
          c={c}
          locale={locale}
          base={base}
          current={s.goalCents}
          onClose={() => setGoalOpen(false)}
          onSave={(v) => {
            setGoalOpen(false);
            run(setGoal(month, v));
          }}
        />
      )}
      {csvOpen && (
        <CsvDialog
          c={c}
          base={base}
          currencies={currencies}
          onClose={() => setCsvOpen(false)}
          onImport={(rows) =>
            start(async () => {
              const r = await importEntries(rows);
              if (r.ok) {
                toast.success(c.csv.done.replace("{n}", String(r.count ?? 0)));
                setCsvOpen(false);
                router.refresh();
              } else toast.error(c.errors[r.error]);
            })
          }
        />
      )}
    </div>
  );
}

function EntryDialog({
  kind,
  c,
  locale,
  base,
  currencies,
  pending,
  onClose,
  onSave,
  works,
}: {
  kind: "INCOME" | "EXPENSE";
  c: C;
  locale: string;
  base: string;
  currencies: string[];
  pending: boolean;
  onClose: () => void;
  onSave: (i: EntryInput) => Promise<boolean>;
  works?: FinWorkProps;
}) {
  const today = new Date().toISOString().slice(0, 10);
  // Spec 2026-11-12 §5: pick the work first (active ones first); it fills platform, project and currency and works out the amount.
  const list = [...(works?.works ?? [])].sort((a, b) => Number(a.status !== "ACTIVE") - Number(b.status !== "ACTIVE"));
  const initialWork = list.find((w) => w.id === works?.openWith) ?? null;
  const [workId, setWorkId] = useState<string>(initialWork?.id ?? "");
  const [tasks, setTasks] = useState("");
  const [auto, setAuto] = useState(true);
  const chosen = list.find((w) => w.id === workId) ?? null;
  const [v, setV] = useState({
    date: today,
    amount: "",
    currency: kind === "INCOME" ? (initialWork?.currency ?? "USD") : base,
    platform: initialWork?.company ?? "",
    project: initialWork?.title ?? "",
    category: "fees",
    hours: "",
    status: "PAID",
    note: "",
  });
  const [bad, setBad] = useState<{ amount?: boolean; hours?: boolean }>({});
  /** Amount worked out from the work's rate, written into the field while the person has not typed their own. */
  const recompute = (w: FinWork | null, hours: string, t: string) => {
    if (!w || !auto) return;
    const x = incomeFrom(w, { hours: parsePositive(hours, 2000, locale), tasks: parsePositive(t, 100000, locale) });
    if (x != null) setV((old) => ({ ...old, amount: String(x) }));
  };
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>
            {kind === "INCOME" ? c.form.title : c.form.titleExpense}
          </DialogTitle>
        </DialogHeader>
        <form
          className="grid gap-3 sm:grid-cols-2"
          onSubmit={(e) => {
            e.preventDefault();
            // QA B-03: read "1.234,56" and "1,234.56"; say which field is wrong and keep the dialog open until the server says ok.
            const amount = parsePositive(v.amount, 1e7, locale);
            const hours =
              kind === "INCOME" && v.hours.trim()
                ? parsePositive(v.hours, 2000, locale)
                : null;
            const wrong = {
              amount: amount == null,
              hours: kind === "INCOME" && !!v.hours.trim() && hours == null,
            };
            setBad(wrong);
            if (wrong.amount || wrong.hours) return;
            void onSave({
              kind,
              date: v.date,
              amount: amount!,
              currency: v.currency,
              platform: v.platform || null,
              project: v.project || null,
              category:
                kind === "EXPENSE"
                  ? (v.category as EntryInput["category"])
                  : null,
              hours,
              status: v.status as "PAID" | "PENDING",
              note: v.note || null,
              workId: kind === "INCOME" ? workId || null : null,
            }).then((ok) => ok && onClose());
          }}
        >
          {works && list.length > 0 && (
            <div className="grid gap-1.5 sm:col-span-2">
              <Label htmlFor="f-work">{works.wc.pickWork}</Label>
              <select
                id="f-work"
                className={sel}
                value={workId}
                onChange={(e) => {
                  const w = list.find((x) => x.id === e.target.value) ?? null;
                  setWorkId(e.target.value);
                  if (w) {
                    setV((old) => ({ ...old, platform: w.company ?? "", project: w.title, currency: w.currency }));
                    recompute(w, v.hours, tasks);
                  }
                }}
              >
                {list.map((w) => (
                  <option key={w.id} value={w.id}>
                    {[w.title, w.company].filter(Boolean).join(" · ")}
                  </option>
                ))}
                <option value="">{works.wc.other}</option>
              </select>
            </div>
          )}
          <div className="grid gap-1.5">
            <Label htmlFor="f-date">{c.form.date}</Label>
            <Input
              id="f-date"
              type="date"
              required
              value={v.date}
              onChange={(e) => setV({ ...v, date: e.target.value })}
            />
          </div>
          <div className="grid grid-cols-[1fr_96px] gap-2">
            <div className="grid gap-1.5">
              <Label htmlFor="f-amount">{c.form.amount}</Label>
              <Input
                id="f-amount"
                inputMode="decimal"
                required
                aria-invalid={bad.amount || undefined}
                aria-describedby={bad.amount ? "f-amount-err" : undefined}
                value={v.amount}
                onChange={(e) => {
                  setAuto(false);
                  setV({ ...v, amount: e.target.value });
                }}
              />
              {chosen && auto && chosen.rateCents != null && v.amount && <p className="text-xs text-muted-foreground">{works?.wc.computed}</p>}
              {bad.amount && (
                <p id="f-amount-err" className="text-xs text-destructive">
                  {c.form.amountInvalid}
                </p>
              )}
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="f-cur">{c.form.currency}</Label>
              <select
                id="f-cur"
                className={sel}
                value={v.currency}
                onChange={(e) => setV({ ...v, currency: e.target.value })}
              >
                {currencies.map((x) => (
                  <option key={x}>{x}</option>
                ))}
              </select>
            </div>
          </div>
          {kind === "EXPENSE" && (
            <div className="grid gap-1.5">
              <Label htmlFor="f-cat">{c.form.category}</Label>
              <select
                id="f-cat"
                className={sel}
                value={v.category}
                onChange={(e) => setV({ ...v, category: e.target.value })}
              >
                {Object.entries(c.form.categories).map(([k, l]) => (
                  <option key={k} value={k}>
                    {l}
                  </option>
                ))}
              </select>
            </div>
          )}
          {!chosen && (
            <div className="grid gap-1.5">
              <Label htmlFor="f-plat">{c.form.platform}</Label>
              <Input
                id="f-plat"
                value={v.platform}
                maxLength={80}
                onChange={(e) => setV({ ...v, platform: e.target.value })}
              />
            </div>
          )}
          {kind === "INCOME" && (
            <>
              {!chosen && (
                <div className="grid gap-1.5">
                  <Label htmlFor="f-proj">{c.form.project}</Label>
                  <Input
                    id="f-proj"
                    value={v.project}
                    maxLength={120}
                    onChange={(e) => setV({ ...v, project: e.target.value })}
                  />
                </div>
              )}
              {chosen?.payType === "TASK" && (
                <div className="grid gap-1.5">
                  <Label htmlFor="f-tasks">{works?.wc.tasks}</Label>
                  <Input
                    id="f-tasks"
                    inputMode="numeric"
                    value={tasks}
                    onChange={(e) => {
                      setTasks(e.target.value);
                      recompute(chosen, v.hours, e.target.value);
                    }}
                  />
                </div>
              )}
              <div className="grid gap-1.5">
                <Label htmlFor="f-hours">{c.form.hours}</Label>
                <Input
                  id="f-hours"
                  inputMode="decimal"
                  aria-invalid={bad.hours || undefined}
                  aria-describedby={bad.hours ? "f-hours-err" : undefined}
                  value={v.hours}
                  onChange={(e) => {
                    setV({ ...v, hours: e.target.value });
                    recompute(chosen, e.target.value, tasks);
                  }}
                />
                {bad.hours && (
                  <p id="f-hours-err" className="text-xs text-destructive">
                    {c.form.hoursInvalid}
                  </p>
                )}
              </div>
              <div className="grid gap-1.5">
                <Label htmlFor="f-status">{c.form.status}</Label>
                <select
                  id="f-status"
                  className={sel}
                  value={v.status}
                  onChange={(e) => setV({ ...v, status: e.target.value })}
                >
                  <option value="PAID">{c.tx.paid}</option>
                  <option value="PENDING">{c.tx.pending}</option>
                </select>
              </div>
            </>
          )}
          <div className="grid gap-1.5 sm:col-span-2">
            <Label htmlFor="f-note">{c.form.note}</Label>
            <Textarea
              id="f-note"
              rows={2}
              maxLength={500}
              value={v.note}
              onChange={(e) => setV({ ...v, note: e.target.value })}
            />
            <p className="text-xs text-muted-foreground">{c.form.noteHint}</p>
          </div>
          <DialogFooter className="sm:col-span-2">
            <Button type="button" variant="outline" onClick={onClose}>
              {c.form.cancel}
            </Button>
            <Button
              type="submit"
              disabled={pending}
              className="bg-brand-button text-white hover:bg-brand-button/90"
            >
              {c.form.save}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function GoalDialog({
  c,
  locale,
  base,
  current,
  onClose,
  onSave,
}: {
  c: C;
  locale: string;
  base: string;
  current: number | null;
  onClose: () => void;
  onSave: (v: number) => void;
}) {
  const [v, setV] = useState(current ? String(current / 100) : "");
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{c.goal.amount}</DialogTitle>
        </DialogHeader>
        <div className="grid gap-1.5">
          <Label htmlFor="g-amount">
            {c.goal.amount} ({base})
          </Label>
          <Input
            id="g-amount"
            inputMode="decimal"
            value={v}
            onChange={(e) => setV(e.target.value)}
          />
        </div>
        <DialogFooter>
          <Button
            onClick={() => onSave(parseUserNumber(v, locale) ?? 0)}
            className="bg-brand-button text-white hover:bg-brand-button/90"
          >
            {c.goal.save}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/** CSV import (APP-222): choose file → map columns → preview count → import. Everything parsed in the browser; the server re-validates. */
function CsvDialog({
  c,
  base,
  currencies,
  onClose,
  onImport,
}: {
  c: C;
  base: string;
  currencies: string[];
  onClose: () => void;
  onImport: (rows: EntryInput[]) => void;
}) {
  const [table, setTable] = useState<string[][] | null>(null);
  const [map, setMap] = useState<Record<string, number>>({});
  const [kind, setKind] = useState<"INCOME" | "EXPENSE">("INCOME");
  const [cur, setCur] = useState("USD");
  const header = table?.[0] ?? [];
  const guess = (h: string[]) => {
    const find = (re: RegExp) => h.findIndex((x) => re.test(x.toLowerCase()));
    return {
      date: find(/date|data|fecha/),
      amount: find(/amount|valor|importe|total|net|gross/),
      currency: find(/currency|moeda|moneda/),
      platform: find(/platform|client|plataforma|cliente|project|projeto/),
      hours: find(/hour|hora/),
      status: find(/status|estado/),
    };
  };
  const rows = useMemo<EntryInput[]>(() => {
    if (!table) return [];
    return table.slice(1).flatMap((r) => {
      const date = map.date >= 0 ? parseDate(r[map.date] ?? "") : null;
      const amount = map.amount >= 0 ? parseAmount(r[map.amount] ?? "") : null;
      if (!date || !amount) return [];
      const rc =
        map.currency >= 0 ? (r[map.currency] ?? "").toUpperCase().trim() : "";
      const st = map.status >= 0 ? (r[map.status] ?? "").toLowerCase() : "";
      return [
        {
          kind,
          date,
          amount,
          currency: currencies.includes(rc) ? rc : cur,
          platform:
            map.platform >= 0
              ? (r[map.platform] ?? "").slice(0, 80) || null
              : null,
          hours:
            kind === "INCOME" && map.hours >= 0
              ? parsePositive(r[map.hours] ?? "", 2000)
              : null,
          status: /pend|process|wait/.test(st) ? "PENDING" : "PAID",
          category: kind === "EXPENSE" ? "other" : null,
        } as EntryInput,
      ];
    });
  }, [table, map, kind, cur, currencies]);

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{c.csv.title}</DialogTitle>
          <DialogDescription>{c.csv.intro}</DialogDescription>
        </DialogHeader>
        <Input
          type="file"
          accept=".csv,text/csv"
          aria-label={c.csv.choose}
          onChange={async (e) => {
            const f = e.target.files?.[0];
            if (!f) return;
            const t = parseCsv(await f.text());
            setTable(t);
            setMap(guess(t[0] ?? []));
          }}
        />
        {table && (
          <div className="grid gap-3">
            <div className="grid grid-cols-2 gap-3">
              <label className="grid gap-1 text-sm">
                {c.csv.kind}
                <select
                  className={sel}
                  value={kind}
                  onChange={(e) =>
                    setKind(e.target.value as "INCOME" | "EXPENSE")
                  }
                >
                  <option value="INCOME">{c.addIncome}</option>
                  <option value="EXPENSE">{c.addExpense}</option>
                </select>
              </label>
              <label className="grid gap-1 text-sm">
                {c.csv.defaultCurrency}
                <select
                  className={sel}
                  value={cur}
                  onChange={(e) => setCur(e.target.value)}
                >
                  {currencies.map((x) => (
                    <option key={x}>{x}</option>
                  ))}
                </select>
              </label>
            </div>
            <p className="text-sm font-medium">{c.csv.map}</p>
            <div className="grid grid-cols-2 gap-3">
              {(
                Object.keys(c.csv.columns) as (keyof C["csv"]["columns"])[]
              ).map((k) => (
                <label key={k} className="grid gap-1 text-sm">
                  {c.csv.columns[k]}
                  <select
                    className={sel}
                    value={map[k] ?? -1}
                    onChange={(e) =>
                      setMap({ ...map, [k]: Number(e.target.value) })
                    }
                  >
                    <option value={-1}>{c.csv.none}</option>
                    {header.map((h, i) => (
                      <option key={i} value={i}>
                        {h || `#${i + 1}`}
                      </option>
                    ))}
                  </select>
                </label>
              ))}
            </div>
            <Pill tone={rows.length ? "success" : "neutral"}>
              {c.csv.preview.replace("{n}", String(rows.length))}
            </Pill>
          </div>
        )}
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>
            {c.form.cancel}
          </Button>
          <Button
            disabled={!rows.length || rows.length > 2000}
            onClick={() => onImport(rows)}
            className="bg-brand-button text-white hover:bg-brand-button/90"
          >
            {c.csv.import}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

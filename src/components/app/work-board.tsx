"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { useRouter, useParams } from "next/navigation";
import { toast } from "sonner";
import { BriefcaseBusiness, MoreHorizontal, Pause, Pencil, Play, Plus, Square, Trash2, Wallet } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";
import { EmptyState, Pill, type PillTone } from "./states";
import { TopBanner } from "./top-banner";
import { createWork, deleteWork, setWorkStatus, updateWork, type WorkResult } from "@/app/actions/app-work";
import { formatMoney, intlLocale } from "@/lib/app/money";
import { parseUserNumber } from "@/lib/app/numbers";
import { FX_CURRENCIES } from "@/lib/app/fx";
import type { WorkRow } from "@/lib/app/work-load";
import type { WORK_COPY } from "@/lib/app/copy-work";

type C = (typeof WORK_COPY)["en"];
const TONE: Record<WorkRow["status"], PillTone> = { ACTIVE: "success", PAUSED: "warning", ENDED: "neutral" };

/** Rate as the person reads it: "$25.00/h", "€1,500.00/month"… */
export function rateLabel(w: Pick<WorkRow, "payType" | "fixedPeriod" | "rateCents" | "currency">, c: C, locale: string) {
  if (w.rateCents == null) return c.pay.none;
  const r = formatMoney(w.rateCents, w.currency, locale);
  const t = w.payType === "HOURLY" ? c.pay.perHour : w.payType === "TASK" ? c.pay.perTask : w.fixedPeriod === "PROJECT" ? c.pay.perProject : c.pay.perMonth;
  return t.replace("{rate}", r);
}

/** "My work" (spec 2026-11-12 §5): active, paused and finished work, each with its rate and what it brought in. */
export function WorkBoard({
  rows,
  base,
  c,
  locale,
  readOnly,
  financeHref,
}: {
  rows: WorkRow[];
  base: string;
  c: C;
  locale: string;
  readOnly: boolean;
  financeHref: string;
}) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [editing, setEditing] = useState<WorkRow | "new" | null>(null);
  const fmt = new Intl.DateTimeFormat(intlLocale(locale), { day: "numeric", month: "short", year: "numeric" });
  const d = (s: string | null) => (s ? fmt.format(new Date(`${s}T12:00:00Z`)) : "—");
  const run = (p: Promise<WorkResult>, ok?: string) =>
    new Promise<boolean>((resolve) =>
      start(async () => {
        const r = await p;
        if (r.ok) {
          if (ok) toast.success(ok);
          router.refresh();
        } else toast.error(c.errors[r.error]);
        resolve(r.ok);
      }),
    );

  const groups = (["ACTIVE", "PAUSED", "ENDED"] as const).map((s) => ({ s, items: rows.filter((r) => r.status === s) })).filter((g) => g.items.length);

  return (
    <div className="flex flex-col gap-4">
      {readOnly && <TopBanner tone="warning">{c.readOnly}</TopBanner>}
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">{c.title}</h1>
          <p className="text-muted-foreground">{c.intro}</p>
        </div>
        {!readOnly && (
          <Button onClick={() => setEditing("new")} className="bg-brand-button text-white hover:bg-brand-button/90">
            <Plus /> {c.add}
          </Button>
        )}
      </div>

      {rows.length === 0 ? (
        <EmptyState icon={<BriefcaseBusiness />} title={c.empty.title} body={c.empty.body} action={!readOnly && <Button onClick={() => setEditing("new")}>{c.add}</Button>} />
      ) : (
        groups.map((g) => (
          <section key={g.s} className="flex flex-col gap-2">
            <h2 className="text-sm font-medium text-muted-foreground">
              {c.sections[g.s === "ACTIVE" ? "active" : g.s === "PAUSED" ? "paused" : "ended"]} · {g.items.length}
            </h2>
            <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
              {g.items.map((w) => (
                <li key={w.id} className={cn("flex min-w-0 flex-col gap-3 rounded-xl border bg-card p-4", w.status === "ENDED" && "bg-muted/30")}>
                  <div className="flex items-start gap-3">
                    <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-brand-soft text-brand">
                      <BriefcaseBusiness className="size-5" aria-hidden />
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="line-clamp-2 font-medium leading-5">{w.title}</p>
                      <p className="truncate text-xs text-muted-foreground">{w.company || "—"}</p>
                    </div>
                    {!readOnly && (
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button size="icon" variant="ghost" className="size-9 shrink-0" aria-label={`${c.actions.edit}: ${w.title}`}>
                            <MoreHorizontal />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                          <DropdownMenuItem onClick={() => setEditing(w)}>
                            <Pencil /> {c.actions.edit}
                          </DropdownMenuItem>
                          {w.status === "ACTIVE" && (
                            <DropdownMenuItem disabled={pending} onClick={() => run(setWorkStatus(w.id, "PAUSED"), c.status.PAUSED)}>
                              <Pause /> {c.actions.pause}
                            </DropdownMenuItem>
                          )}
                          {w.status !== "ACTIVE" && (
                            <DropdownMenuItem disabled={pending} onClick={() => run(setWorkStatus(w.id, "ACTIVE"), c.status.ACTIVE)}>
                              <Play /> {c.actions.resume}
                            </DropdownMenuItem>
                          )}
                          {w.status !== "ENDED" && (
                            <DropdownMenuItem disabled={pending} onClick={() => window.confirm(c.actions.endConfirm) && run(setWorkStatus(w.id, "ENDED"), c.status.ENDED)}>
                              <Square /> {c.actions.end}
                            </DropdownMenuItem>
                          )}
                          <DropdownMenuSeparator />
                          <DropdownMenuItem disabled={pending} className="text-destructive focus:text-destructive" onClick={() => window.confirm(c.actions.removeConfirm) && run(deleteWork(w.id))}>
                            <Trash2 /> {c.actions.remove}
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    )}
                  </div>
                  <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                    <Pill tone={TONE[w.status]}>{c.status[w.status]}</Pill>
                    <span>{w.status === "ENDED" ? c.ended.replace("{from}", d(w.startDate)).replace("{to}", d(w.endDate)) : c.since.replace("{date}", d(w.startDate))}</span>
                    <span>· {rateLabel(w, c, locale)}</span>
                  </div>
                  <dl className="grid grid-cols-3 gap-2 rounded-lg bg-muted/50 p-2.5 text-center">
                    <div>
                      <dt className="text-[11px] text-muted-foreground">{c.thisMonth}</dt>
                      <dd className="text-sm font-semibold tabular-nums">{formatMoney(w.monthCents, base, locale)}</dd>
                    </div>
                    <div>
                      <dt className="text-[11px] text-muted-foreground">{c.total}</dt>
                      <dd className="text-sm font-semibold tabular-nums">{formatMoney(w.totalCents, base, locale)}</dd>
                    </div>
                    <div>
                      <dt className="text-[11px] text-muted-foreground">{c.incomes.replace("{n}", String(w.incomes))}</dt>
                      <dd className="text-sm font-semibold tabular-nums">{c.hours.replace("{n}", String(Math.round(w.hours * 10) / 10))}</dd>
                    </div>
                  </dl>
                  {w.applicationId && <p className="text-xs text-muted-foreground">{c.fromApplication}</p>}
                  {!readOnly && w.status !== "ENDED" && (
                    <Button size="sm" variant="outline" className="mt-auto self-start" asChild>
                      <Link href={`${financeHref}?add=income&work=${encodeURIComponent(w.id)}`}>
                        <Wallet /> {c.addIncome}
                      </Link>
                    </Button>
                  )}
                </li>
              ))}
            </ul>
          </section>
        ))
      )}

      {editing && (
        <WorkDialog
          key={editing === "new" ? "new" : editing.id}
          w={editing === "new" ? null : editing}
          c={c}
          pending={pending}
          onClose={() => setEditing(null)}
          onSave={async (input) => {
            const ok = await run(editing === "new" ? createWork(input) : updateWork(editing.id, input), c.saved);
            if (ok) setEditing(null);
          }}
        />
      )}
    </div>
  );
}

function WorkDialog({ w, c, pending, onClose, onSave }: { w: WorkRow | null; c: C; pending: boolean; onClose: () => void; onSave: (input: Parameters<typeof createWork>[0]) => void }) {
  // APP-526 QA I1: amounts are read by locale ("1.500" in pt = 1500).
  const locale = String(useParams<{ locale?: string }>()?.locale ?? "pt");
  const [title, setTitle] = useState(w?.title ?? "");
  const [company, setCompany] = useState(w?.company ?? "");
  const [payType, setPayType] = useState<"HOURLY" | "TASK" | "FIXED">((w?.payType as "HOURLY") ?? "HOURLY");
  const [period, setPeriod] = useState<"MONTH" | "PROJECT">((w?.fixedPeriod as "MONTH") ?? "MONTH");
  const [rate, setRate] = useState(w?.rateCents != null ? String(w.rateCents / 100) : "");
  const [currency, setCurrency] = useState(w?.currency ?? "USD");
  const [startDate, setStartDate] = useState(w?.startDate ?? new Date().toISOString().slice(0, 10));
  const [endDate, setEndDate] = useState(w?.endDate ?? "");
  const [notes, setNotes] = useState(w?.notes ?? "");
  const [bad, setBad] = useState<{ title?: boolean; rate?: boolean }>({});
  const submit = () => {
    const r = rate.trim() ? parseUserNumber(rate, locale) : null;
    const errs = { title: !title.trim(), rate: rate.trim() !== "" && (r == null || r < 0) };
    setBad(errs);
    if (errs.title || errs.rate) return;
    onSave({
      title,
      company: company || null,
      payType,
      fixedPeriod: payType === "FIXED" ? period : null,
      rate: r,
      currency,
      startDate: startDate || null,
      endDate: w?.status === "ENDED" ? endDate || null : null,
      status: w?.status ?? "ACTIVE",
      notes: notes || null,
    });
  };
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{w ? c.form.titleEdit : c.form.titleNew}</DialogTitle>
        </DialogHeader>
        <div className="grid gap-4">
          <div className="grid gap-1.5">
            <Label htmlFor="wk-title">{c.form.name}</Label>
            <Input id="wk-title" value={title} maxLength={200} aria-invalid={bad.title} onChange={(e) => setTitle(e.target.value)} />
            {bad.title && <p className="text-xs text-destructive">{c.form.nameRequired}</p>}
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="wk-company">{c.form.company}</Label>
            <Input id="wk-company" value={company} maxLength={120} onChange={(e) => setCompany(e.target.value)} />
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="wk-pay">{c.form.payType}</Label>
            <select id="wk-pay" value={payType} onChange={(e) => setPayType(e.target.value as "HOURLY")} className="h-10 rounded-md border bg-card px-2 text-sm">
              {(["HOURLY", "TASK", "FIXED"] as const).map((p) => (
                <option key={p} value={p}>
                  {c.pay[p]}
                </option>
              ))}
            </select>
          </div>
          {payType === "FIXED" && (
            <div className="grid gap-1.5">
              <Label htmlFor="wk-period">{c.form.period}</Label>
              <select id="wk-period" value={period} onChange={(e) => setPeriod(e.target.value as "MONTH")} className="h-10 rounded-md border bg-card px-2 text-sm">
                <option value="MONTH">{c.pay.MONTH}</option>
                <option value="PROJECT">{c.pay.PROJECT}</option>
              </select>
            </div>
          )}
          <div className="grid grid-cols-[minmax(0,1fr)_7rem] gap-2">
            <div className="grid gap-1.5">
              <Label htmlFor="wk-rate">{c.form.rate}</Label>
              <Input id="wk-rate" inputMode="decimal" value={rate} aria-invalid={bad.rate} onChange={(e) => setRate(e.target.value)} />
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="wk-cur">{c.form.currency}</Label>
              <select id="wk-cur" value={currency} onChange={(e) => setCurrency(e.target.value)} className="h-10 rounded-md border bg-card px-2 text-sm">
                {FX_CURRENCIES.map((x) => (
                  <option key={x} value={x}>
                    {x}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div className={cn("grid gap-2", w?.status === "ENDED" && "grid-cols-2")}>
            <div className="grid gap-1.5">
              <Label htmlFor="wk-start">{c.form.start}</Label>
              <Input id="wk-start" type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} />
            </div>
            {w?.status === "ENDED" && (
              <div className="grid gap-1.5">
                <Label htmlFor="wk-end">{c.form.end}</Label>
                <Input id="wk-end" type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} />
              </div>
            )}
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="wk-notes">{c.form.notes}</Label>
            <Textarea id="wk-notes" rows={3} maxLength={1000} value={notes} onChange={(e) => setNotes(e.target.value)} />
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>
            {c.form.cancel}
          </Button>
          <Button className="bg-brand-button text-white hover:bg-brand-button/90" disabled={pending} onClick={submit}>
            {c.form.save}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

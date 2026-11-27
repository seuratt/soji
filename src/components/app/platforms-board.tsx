"use client";

import { useState, useTransition } from "react";
import { useRouter, useParams } from "next/navigation";
import { toast } from "sonner";
import { Clock, Layers, Plus, Trash2, Upload } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { cn } from "@/lib/utils";
import { EmptyState, Pill, type PillTone } from "./states";
import { TopBanner } from "./top-banner";
import { CsvImportDialog } from "./csv-import-dialog";
import {
  deletePlatform,
  deleteSession,
  importSessions,
  logSession,
  savePlatform,
  type PlatResult,
} from "@/app/actions/app-platforms";
import {
  PAY_CADENCES,
  PLATFORM_STAGES,
  parseHours,
  type PanelRow,
  type PlatformStage,
} from "@/lib/app/platforms";
import { readSessionsCsv } from "@/lib/app/csv-import";
import { formatMoney, intlLocale, REAL_HOURLY_HELP, REAL_HOURLY_MISSING_FX } from "@/lib/app/money";
import { parseUserNumber } from "@/lib/app/numbers";
import { FX_CURRENCIES } from "@/lib/app/fx";
import type { PlatformsCopy } from "@/lib/app/copy-platforms";

export type SessionRow = {
  id: string;
  platform: string;
  date: string;
  minutes: number;
  note: string | null;
};

const TONE: Record<PlatformStage, PillTone> = {
  ACTIVE: "success",
  ASSESSMENT: "info",
  APPLYING: "brand",
  WAITLIST: "warning",
  PAUSED: "warning",
  ENDED: "neutral",
};
const hm = (m: number) =>
  m <= 0
    ? "—"
    : `${Math.floor(m / 60)}h${m % 60 ? String(m % 60).padStart(2, "0") : ""}`;
const fill = (s: string, v: Record<string, string>) =>
  s.replace(/\{(\w+)\}/g, (_, k) => v[k] ?? "");

/** Platforms panel (spec PRO v2 §5–6): one row per platform with stage, rate, payday, this month's money and hours, and €/h. */
export function PlatformsBoard({
  rows,
  sessions,
  base,
  c,
  locale,
  readOnly,
  embedded = false,
}: {
  rows: PanelRow[];
  sessions: SessionRow[];
  base: string;
  c: PlatformsCopy;
  locale: string;
  readOnly: boolean;
  /** APP-525: inside the v2 Dinheiro page (it owns the h1 and the primary): no title, "+ Plataforma" as a secondary. */
  embedded?: boolean;
}) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [editing, setEditing] = useState<PanelRow | "new" | null>(null);
  const [logging, setLogging] = useState<string | null>(null);
  const [importing, setImporting] = useState(false);
  const money = (cents: number) => formatMoney(cents, base, locale);
  const fmt = new Intl.DateTimeFormat(intlLocale(locale), {
    day: "numeric",
    month: "short",
  });
  const run = (p: Promise<PlatResult>) =>
    new Promise<boolean>((resolve) =>
      start(async () => {
        const r = await p;
        if (r.ok) router.refresh();
        else toast.error(c.csv.error);
        resolve(r.ok);
      }),
    );
  const names = rows.map((r) => r.name);

  return (
    <div className="flex flex-col gap-4">
      {readOnly && <TopBanner tone="warning">{c.readOnly}</TopBanner>}
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="max-w-2xl">
          {!embedded && <h1 className="text-2xl font-semibold tracking-tight">{c.title}</h1>}
          <p className="text-muted-foreground">{c.intro}</p>
        </div>
        {!readOnly && (
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" onClick={() => setImporting(true)}>
              <Upload /> {c.importHours}
            </Button>
            <Button variant="outline" onClick={() => setLogging("")}>
              <Clock /> {c.logHours}
            </Button>
            <Button
              onClick={() => setEditing("new")}
              variant={embedded ? "outline" : "default"}
              className={embedded ? undefined : "bg-brand-button text-white hover:bg-brand-button/90"}
            >
              <Plus /> {c.add}
            </Button>
          </div>
        )}
      </div>

      {rows.length === 0 ? (
        <EmptyState
          icon={<Layers />}
          title={c.title}
          body={c.empty}
          action={
            !readOnly && (
              <Button onClick={() => setEditing("new")}>{c.add}</Button>
            )
          }
        />
      ) : (
        <>
          {/* Phones (council 2026-11-18): one card per platform with the real €/hour first, instead of a table cut at the right. */}
          <ul className="flex flex-col gap-3 md:hidden">
            {rows.map((r) => (
              <li
                key={r.key}
                className={cn(
                  "rounded-xl border bg-card p-4",
                  r.stage === "ENDED" && "text-muted-foreground",
                )}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    {readOnly ? (
                      <p className="font-medium">{r.name}</p>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setEditing(r)}
                        className="text-left font-medium underline-offset-4 hover:underline"
                      >
                        {r.name}
                      </button>
                    )}
                    <div className="mt-1">
                      {r.stage ? (
                        <Pill tone={TONE[r.stage]}>{c.stages[r.stage]}</Pill>
                      ) : (
                        <Pill>{c.noStage}</Pill>
                      )}
                    </div>
                  </div>
                  <div className="text-right">
                    <p className="text-lg font-semibold tabular-nums">
                      {r.perHourCents != null ? money(r.perHourCents) : <span title={r.perHourReason === "missing_fx" ? (REAL_HOURLY_MISSING_FX[locale] ?? REAL_HOURLY_MISSING_FX.en) : undefined}>—</span>}
                    </p>
                    <p className="text-xs text-muted-foreground" title={REAL_HOURLY_HELP[locale] ?? REAL_HOURLY_HELP.en}>
                      {c.cols.perHour}
                    </p>
                  </div>
                </div>
                <dl className="mt-3 grid grid-cols-3 gap-2 text-xs">
                  <div>
                    <dt className="text-muted-foreground">{c.cols.earned}</dt>
                    <dd className="font-medium tabular-nums">
                      {r.earnedCents ? money(r.earnedCents) : "—"}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-muted-foreground">{c.cols.hours}</dt>
                    <dd className="font-medium tabular-nums">
                      {hm(r.minutes)}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-muted-foreground">{c.cols.rate}</dt>
                    <dd className="font-medium tabular-nums">
                      {r.rateCents != null
                        ? `${formatMoney(r.rateCents, r.currency, locale)}/h`
                        : "—"}
                    </dd>
                  </div>
                </dl>
                {!readOnly && (
                  <Button
                    variant="outline"
                    size="sm"
                    className="mt-3 w-full"
                    onClick={() => setLogging(r.name)}
                  >
                    <Clock /> {c.logHours}
                  </Button>
                )}
              </li>
            ))}
          </ul>
          <div className="hidden overflow-x-auto rounded-xl border bg-card md:block">
            <table className="w-full min-w-[860px] text-sm">
              <thead className="border-b text-left text-xs text-muted-foreground">
                <tr>
                  <th className="px-4 py-2.5 font-medium">{c.cols.platform}</th>
                  <th className="px-3 py-2.5 font-medium">{c.cols.stage}</th>
                  <th className="px-3 py-2.5 font-medium">{c.cols.rate}</th>
                  <th className="px-3 py-2.5 font-medium">{c.cols.pay}</th>
                  <th className="px-3 py-2.5 text-right font-medium">
                    {c.cols.apps}
                  </th>
                  <th className="px-3 py-2.5 text-right font-medium">
                    {c.cols.earned}
                  </th>
                  <th className="px-3 py-2.5 text-right font-medium">
                    {c.cols.hours}
                  </th>
                  <th className="px-4 py-2.5 text-right font-medium" title={REAL_HOURLY_HELP[locale] ?? REAL_HOURLY_HELP.en}>
                    {c.cols.perHour}
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {rows.map((r) => (
                  <tr
                    key={r.key}
                    className={cn(
                      "align-top",
                      r.stage === "ENDED" && "text-muted-foreground",
                    )}
                  >
                    <td className="px-4 py-3">
                      {readOnly ? (
                        <span className="font-medium">{r.name}</span>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setEditing(r)}
                          className="text-left font-medium underline-offset-4 hover:underline focus-visible:underline"
                        >
                          {r.name}
                        </button>
                      )}
                      {r.activeWorks > 0 && (
                        <p className="text-xs text-muted-foreground">
                          {c.cols.works}: {r.activeWorks}
                        </p>
                      )}
                    </td>
                    <td className="px-3 py-3">
                      {r.stage ? (
                        <Pill tone={TONE[r.stage]}>{c.stages[r.stage]}</Pill>
                      ) : (
                        <Pill>{c.noStage}</Pill>
                      )}
                      {r.stage && !r.stageManual && (
                        <p className="mt-1 text-xs text-muted-foreground">
                          {c.auto}
                        </p>
                      )}
                    </td>
                    <td className="px-3 py-3 tabular-nums">
                      {r.rateCents != null
                        ? `${formatMoney(r.rateCents, r.currency, locale)}/h`
                        : "—"}
                    </td>
                    <td className="px-3 py-3">
                      {r.payCadence
                        ? c.cadences[
                            r.payCadence as keyof PlatformsCopy["cadences"]
                          ]
                        : "—"}
                      {r.payDay && (
                        <p className="text-xs text-muted-foreground">
                          {r.payDay}
                        </p>
                      )}
                    </td>
                    <td className="px-3 py-3 text-right tabular-nums">
                      {r.applications || "—"}
                    </td>
                    <td className="px-3 py-3 text-right tabular-nums">
                      {r.earnedCents ? money(r.earnedCents) : "—"}
                      {r.pendingCents > 0 && (
                        <p className="text-xs text-muted-foreground">
                          {fill(c.pending, { amount: money(r.pendingCents) })}
                        </p>
                      )}
                    </td>
                    <td className="px-3 py-3 text-right tabular-nums">
                      {hm(r.minutes)}
                      {!readOnly && (
                        <button
                          type="button"
                          onClick={() => setLogging(r.name)}
                          className="block w-full text-right text-xs text-brand underline-offset-4 hover:underline"
                        >
                          + {c.logHours}
                        </button>
                      )}
                    </td>
                    <td className="px-4 py-3 text-right font-semibold tabular-nums">
                      {r.perHourCents != null ? money(r.perHourCents) : <span title={r.perHourReason === "missing_fx" ? (REAL_HOURLY_MISSING_FX[locale] ?? REAL_HOURLY_MISSING_FX.en) : undefined}>—</span>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}

      <section className="flex flex-col gap-2">
        <h2 className="text-sm font-medium text-muted-foreground">
          {c.recent}
        </h2>
        {sessions.length === 0 ? (
          <p className="rounded-xl border border-dashed bg-card px-4 py-6 text-center text-sm text-muted-foreground">
            {c.noSessions}
          </p>
        ) : (
          <ul className="divide-y rounded-xl border bg-card text-sm">
            {sessions.map((s) => (
              <li key={s.id} className="flex items-center gap-3 px-4 py-2.5">
                <span className="w-16 shrink-0 text-muted-foreground tabular-nums">
                  {fmt.format(new Date(`${s.date}T12:00:00Z`))}
                </span>
                <span className="min-w-0 flex-1 truncate">
                  <span className="font-medium">{s.platform}</span>
                  {s.note && (
                    <span className="text-muted-foreground"> · {s.note}</span>
                  )}
                </span>
                <span className="tabular-nums">{hm(s.minutes)}</span>
                {!readOnly && (
                  <Button
                    size="icon"
                    variant="ghost"
                    className="size-8"
                    disabled={pending}
                    aria-label={`${c.deleteSession}: ${s.platform} ${s.date}`}
                    onClick={() => run(deleteSession(s.id))}
                  >
                    <Trash2 />
                  </Button>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>

      {editing && (
        <PlatformDialog
          row={editing === "new" ? null : editing}
          c={c}
          pending={pending}
          onClose={() => setEditing(null)}
          onSave={async (v) => (await run(savePlatform(v))) && setEditing(null)}
          onDelete={async (id) =>
            (await run(deletePlatform(id))) && setEditing(null)
          }
        />
      )}
      {logging !== null && (
        <HoursDialog
          platform={logging}
          names={names}
          c={c}
          pending={pending}
          onClose={() => setLogging(null)}
          onSave={async (v) => (await run(logSession(v))) && setLogging(null)}
        />
      )}
      <CsvImportDialog
        open={importing}
        onClose={() => setImporting(false)}
        title={c.csv.hoursTitle}
        intro={c.csv.hoursIntro}
        c={c.csv}
        parse={readSessionsCsv}
        line={(s) =>
          `${s.date} · ${s.platform} · ${hm(s.minutes)}${s.note ? ` · ${s.note}` : ""}`
        }
        onImport={importSessions}
      />
    </div>
  );
}

type PlatformValues = Parameters<typeof savePlatform>[0];

function PlatformDialog({
  row,
  c,
  pending,
  onClose,
  onSave,
  onDelete,
}: {
  row: PanelRow | null;
  c: PlatformsCopy;
  pending: boolean;
  onClose: () => void;
  onSave: (v: PlatformValues) => void;
  onDelete: (id: string) => void;
}) {
  // APP-526 QA I1: amounts are read by locale ("1.500" in pt = 1500).
  const locale = String(useParams<{ locale?: string }>()?.locale ?? "pt");
  const [name, setName] = useState(row?.name ?? "");
  const [stage, setStage] = useState<string>(
    row?.stageManual ? (row.stage ?? "") : "",
  );
  const [rate, setRate] = useState(
    row?.rateCents != null ? String(row.rateCents / 100) : "",
  );
  const [currency, setCurrency] = useState(row?.currency ?? "USD");
  const [cadence, setCadence] = useState(row?.payCadence ?? "");
  const [payDay, setPayDay] = useState(row?.payDay ?? "");
  const [notes, setNotes] = useState(row?.notes ?? "");
  const [bad, setBad] = useState<{ name?: boolean; rate?: boolean }>({});
  const submit = () => {
    const r = rate.trim() ? parseUserNumber(rate, locale) : null;
    const errs = {
      name: !name.trim(),
      rate: rate.trim() !== "" && (r == null || r < 0),
    };
    setBad(errs);
    if (errs.name || errs.rate) return;
    onSave({
      id: row?.id ?? null,
      name: name.trim(),
      stage: (stage || null) as PlatformValues["stage"],
      rate: r,
      currency,
      payCadence: (cadence || null) as PlatformValues["payCadence"],
      payDay: payDay.trim() || null,
      notes: notes.trim() || null,
    });
  };
  const sel = "h-10 rounded-md border bg-card px-2 text-sm";
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{row?.name || c.form.title}</DialogTitle>
        </DialogHeader>
        <div className="grid gap-4">
          <div className="grid gap-1.5">
            <Label htmlFor="pl-name">{c.form.name}</Label>
            <Input
              id="pl-name"
              value={name}
              maxLength={80}
              aria-invalid={bad.name}
              disabled={!!row?.id}
              onChange={(e) => setName(e.target.value)}
            />
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="pl-stage">{c.form.stage}</Label>
            <select
              id="pl-stage"
              value={stage}
              onChange={(e) => setStage(e.target.value)}
              className={sel}
            >
              <option value="">{c.form.stageAuto}</option>
              {PLATFORM_STAGES.map((s) => (
                <option key={s} value={s}>
                  {c.stages[s]}
                </option>
              ))}
            </select>
          </div>
          <div className="grid grid-cols-[minmax(0,1fr)_7rem] gap-2">
            <div className="grid gap-1.5">
              <Label htmlFor="pl-rate">{c.form.rate}</Label>
              <Input
                id="pl-rate"
                inputMode="decimal"
                value={rate}
                aria-invalid={bad.rate}
                onChange={(e) => setRate(e.target.value)}
              />
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="pl-cur">{c.form.currency}</Label>
              <select
                id="pl-cur"
                value={currency}
                onChange={(e) => setCurrency(e.target.value)}
                className={sel}
              >
                {FX_CURRENCIES.map((x) => (
                  <option key={x} value={x}>
                    {x}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div className="grid gap-1.5">
              <Label htmlFor="pl-cad">{c.form.cadence}</Label>
              <select
                id="pl-cad"
                value={cadence}
                onChange={(e) => setCadence(e.target.value)}
                className={sel}
              >
                <option value="">—</option>
                {PAY_CADENCES.map((x) => (
                  <option key={x} value={x}>
                    {c.cadences[x]}
                  </option>
                ))}
              </select>
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="pl-day">{c.form.payDay}</Label>
              <Input
                id="pl-day"
                value={payDay}
                maxLength={40}
                onChange={(e) => setPayDay(e.target.value)}
              />
            </div>
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="pl-notes">{c.form.notes}</Label>
            <Textarea
              id="pl-notes"
              rows={3}
              maxLength={1000}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
            />
          </div>
        </div>
        <DialogFooter className="gap-2 sm:justify-between">
          {row?.id ? (
            <Button
              variant="ghost"
              className="text-destructive hover:text-destructive"
              disabled={pending}
              onClick={() => onDelete(row.id!)}
            >
              <Trash2 /> {c.form.delete}
            </Button>
          ) : (
            <span />
          )}
          <div className="flex gap-2">
            <Button variant="outline" onClick={onClose}>
              {c.form.cancel}
            </Button>
            <Button
              className="bg-brand-button text-white hover:bg-brand-button/90"
              disabled={pending}
              onClick={submit}
            >
              {c.form.save}
            </Button>
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function HoursDialog({
  platform,
  names,
  c,
  pending,
  onClose,
  onSave,
}: {
  platform: string;
  names: string[];
  c: PlatformsCopy;
  pending: boolean;
  onClose: () => void;
  onSave: (v: Parameters<typeof logSession>[0]) => void;
}) {
  const [name, setName] = useState(platform);
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [hours, setHours] = useState("");
  const [note, setNote] = useState("");
  const [bad, setBad] = useState<{ name?: boolean; hours?: boolean }>({});
  const submit = () => {
    const errs = { name: !name.trim(), hours: parseHours(hours) == null };
    setBad(errs);
    if (errs.name || errs.hours) return;
    onSave({ platform: name.trim(), date, hours, note: note.trim() || null });
  };
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{c.hoursForm.title}</DialogTitle>
        </DialogHeader>
        <div className="grid gap-4">
          <div className="grid gap-1.5">
            <Label htmlFor="hr-pl">{c.hoursForm.platform}</Label>
            <Input
              id="hr-pl"
              list="hr-pl-names"
              value={name}
              maxLength={80}
              aria-invalid={bad.name}
              onChange={(e) => setName(e.target.value)}
            />
            <datalist id="hr-pl-names">
              {names.map((n) => (
                <option key={n} value={n} />
              ))}
            </datalist>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div className="grid gap-1.5">
              <Label htmlFor="hr-date">{c.hoursForm.date}</Label>
              <Input
                id="hr-date"
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
              />
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="hr-h">{c.hoursForm.hours}</Label>
              <Input
                id="hr-h"
                value={hours}
                placeholder="2h30"
                aria-invalid={bad.hours}
                aria-describedby="hr-h-hint"
                onChange={(e) => setHours(e.target.value)}
              />
            </div>
          </div>
          <p
            id="hr-h-hint"
            className={cn(
              "-mt-2 text-xs",
              bad.hours ? "text-destructive" : "text-muted-foreground",
            )}
          >
            {bad.hours ? c.hoursForm.invalid : c.hoursForm.hoursHint}
          </p>
          <div className="grid gap-1.5">
            <Label htmlFor="hr-note">{c.hoursForm.note}</Label>
            <Input
              id="hr-note"
              value={note}
              maxLength={300}
              onChange={(e) => setNote(e.target.value)}
            />
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>
            {c.form.cancel}
          </Button>
          <Button
            className="bg-brand-button text-white hover:bg-brand-button/90"
            disabled={pending}
            onClick={submit}
          >
            {c.hoursForm.save}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

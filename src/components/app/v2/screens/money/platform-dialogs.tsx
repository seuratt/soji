"use client";

import * as React from "react";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/app/v2/ui/dialog";
import { Field, Input, Textarea, focusFirstInvalid } from "@/components/app/v2/ui/field";
import { Select } from "@/components/app/v2/ui/select";
import { Button } from "@/components/app/v2/ui/button";
import { savePlatform } from "@/app/actions/app-platforms";
import { createWork, updateWork } from "@/app/actions/app-work";
import { parseMoneyInput } from "@/lib/app/format";
import { PAY_CADENCES } from "@/lib/app/platforms";
import { PAY_TYPES, WORK_STATUSES } from "@/lib/app/work";
import type { PanelWork, PlatformPanelData } from "@/lib/app/platforms-v2";
import type { MoneyPlatformsCopy } from "@/lib/app/copy-money-platforms";
import type { PlatformsCopy } from "@/lib/app/copy-platforms";
import type { WORK_COPY } from "@/lib/app/copy-work";

type WorkCopy = (typeof WORK_COPY)["pt"];

const fill = (s: string, v: Record<string, string | number>) => s.replace(/\{(\w+)\}/g, (m, k: string) => (k in v ? String(v[k]) : m));
/** "25,5" (pt/es) or "25.5" (en) for an amount already stored, in the form. */
const localAmount = (cents: number | null, locale: string) => (cents == null ? "" : locale === "en" ? String(cents / 100) : String(cents / 100).replace(".", ","));

export type Saved = (message: string) => void;

/**
 * Platform details (rate, currency, cadence, payday, notes) — or a new platform with its name (APP-528). Library fields only;
 * the rate is read by locale (parseMoneyInput, APP-526: "25,50" in pt). Saves with the existing savePlatform action.
 */
export function DetailsDialog({
  name,
  current,
  c,
  pc,
  locale,
  currencies,
  onClose,
  onSaved,
}: {
  /** null: a new platform (asks for the name). */
  name: string | null;
  current: PlatformPanelData["platform"];
  c: MoneyPlatformsCopy;
  pc: PlatformsCopy;
  locale: string;
  currencies: string[];
  onClose: () => void;
  onSaved: Saved;
}) {
  const d = c.details;
  const [newName, setNewName] = React.useState("");
  const [rate, setRate] = React.useState(localAmount(current?.rateCents ?? null, locale));
  const [currency, setCurrency] = React.useState(current?.currency ?? "USD");
  const [cadence, setCadence] = React.useState<string>(current?.payCadence ?? "");
  const [payDay, setPayDay] = React.useState(current?.payDay ?? "");
  const [notes, setNotes] = React.useState(current?.notes ?? "");
  const [errors, setErrors] = React.useState<{ name?: string; rate?: string }>({});
  const [pending, setPending] = React.useState(false);
  const formRef = React.useRef<HTMLFormElement>(null);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const finalName = (name ?? newName).trim();
    const r = rate.trim() ? parseMoneyInput(rate, locale) : null;
    const errs: typeof errors = {};
    if (!finalName) errs.name = d.nameRequired;
    if (rate.trim() && r == null) errs.rate = d.rateInvalid;
    setErrors(errs);
    if (Object.keys(errs).length) {
      requestAnimationFrame(() => focusFirstInvalid(formRef.current));
      return;
    }
    setPending(true);
    try {
      const res = await savePlatform({
        id: current?.id ?? null,
        name: current?.name ?? finalName,
        stage: (current?.stage ?? null) as Parameters<typeof savePlatform>[0]["stage"],
        rate: r,
        currency,
        payCadence: (cadence || null) as Parameters<typeof savePlatform>[0]["payCadence"],
        payDay: payDay.trim() || null,
        notes: notes.trim() || null,
      });
      if (!res.ok) {
        setErrors({ rate: res.error === "invalid" ? d.rateInvalid : c.toast.error });
        return;
      }
      onSaved(c.toast.detailsSaved);
    } catch {
      setErrors({ rate: c.toast.undoNetwork });
    } finally {
      setPending(false);
    }
  };

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent>
        <DialogHeader closeLabel={d.cancel}>
          <DialogTitle>{name == null ? d.nameTitle : fill(d.title, { p: name })}</DialogTitle>
        </DialogHeader>
        <form ref={formRef} onSubmit={submit} noValidate className="v2-entry-form">
          {name == null && (
            <Field label={d.name} error={errors.name} required>
              <Input name="name" maxLength={80} autoComplete="off" value={newName} onChange={(e) => setNewName(e.target.value)} invalid={Boolean(errors.name)} />
            </Field>
          )}
          <div className="v2-entry-grid">
            <Field label={d.rate} hint={d.rateHint} error={errors.rate}>
              <Input name="rate" inputMode="decimal" autoComplete="off" value={rate} onChange={(e) => setRate(e.target.value)} invalid={Boolean(errors.rate)} />
            </Field>
            <Field label={d.currency}>
              <Select value={currency} onValueChange={setCurrency} options={currencies.map((x) => ({ value: x, label: x }))} />
            </Field>
          </div>
          <Field label={d.cadence}>
            <Select
              value={cadence || "none"}
              onValueChange={(v) => setCadence(v === "none" ? "" : v)}
              options={[{ value: "none", label: c.panel.none }, ...PAY_CADENCES.map((k) => ({ value: k, label: pc.cadences[k] }))]}
            />
          </Field>
          <Field label={d.payDay} hint={d.payDayHint}>
            <Input name="payDay" maxLength={40} autoComplete="off" value={payDay} onChange={(e) => setPayDay(e.target.value)} />
          </Field>
          <Field label={d.notes}>
            <Textarea name="notes" maxLength={1000} rows={3} value={notes} onChange={(e) => setNotes(e.target.value)} />
          </Field>
          <DialogFooter>
            <Button type="submit" size="lg" block loading={pending}>
              {d.save}
            </Button>
            <Button type="button" variant="ghost" block disabled={pending} onClick={onClose}>
              {d.cancel}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

/**
 * New / edit a work (ex-`/app/work`, APP-528): what you do, platform or client, pay type and rate, start/end, status, notes.
 * Library fields only; createWork / updateWork as v1.
 */
export function WorkDialog({
  work,
  company,
  c,
  wc,
  locale,
  today,
  currencies,
  onClose,
  onSaved,
}: {
  work: PanelWork | null;
  /** The panel's platform (prefilled for a new work; null for "work without a platform"). */
  company: string | null;
  c: MoneyPlatformsCopy;
  wc: WorkCopy;
  locale: string;
  today: string;
  currencies: string[];
  onClose: () => void;
  onSaved: Saved;
}) {
  const f = c.work;
  const [title, setTitle] = React.useState(work?.title ?? "");
  const [comp, setComp] = React.useState(work?.company ?? company ?? "");
  const [payType, setPayType] = React.useState<(typeof PAY_TYPES)[number]>((work?.payType as (typeof PAY_TYPES)[number]) ?? "HOURLY");
  const [period, setPeriod] = React.useState<"MONTH" | "PROJECT">(work?.fixedPeriod === "PROJECT" ? "PROJECT" : "MONTH");
  const [rate, setRate] = React.useState(localAmount(work?.rateCents ?? null, locale));
  const [currency, setCurrency] = React.useState(work?.currency ?? "USD");
  const [start, setStart] = React.useState(work?.startDate ?? today);
  const [end, setEnd] = React.useState(work?.endDate ?? "");
  const [status, setStatus] = React.useState<(typeof WORK_STATUSES)[number]>(work?.status ?? "ACTIVE");
  const [notes, setNotes] = React.useState(work?.notes ?? "");
  const [errors, setErrors] = React.useState<{ title?: string; rate?: string; form?: string }>({});
  const [pending, setPending] = React.useState(false);
  const formRef = React.useRef<HTMLFormElement>(null);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const r = rate.trim() ? parseMoneyInput(rate, locale) : null;
    const errs: typeof errors = {};
    if (!title.trim()) errs.title = f.nameRequired;
    if (rate.trim() && r == null) errs.rate = f.rateInvalid;
    setErrors(errs);
    if (Object.keys(errs).length) {
      requestAnimationFrame(() => focusFirstInvalid(formRef.current));
      return;
    }
    const input = {
      title: title.trim(),
      company: comp.trim() || null,
      payType,
      fixedPeriod: payType === "FIXED" ? period : null,
      rate: r,
      currency,
      startDate: start || null,
      endDate: status === "ENDED" ? end || null : null,
      status,
      notes: notes.trim() || null,
    };
    setPending(true);
    try {
      const res = work ? await updateWork(work.id, input) : await createWork(input);
      if (!res.ok) {
        setErrors({ form: res.error === "signed_out" ? c.toast.signedOut : res.error === "forbidden" ? c.toast.forbidden : c.toast.error });
        return;
      }
      onSaved(work ? c.toast.workSaved : c.toast.workCreated);
    } catch {
      setErrors({ form: c.toast.undoNetwork });
    } finally {
      setPending(false);
    }
  };

  const payOptions = PAY_TYPES.map((k) => ({ value: k, label: wc.pay[k] }));
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent>
        <DialogHeader closeLabel={f.cancel}>
          <DialogTitle>{work ? f.titleEdit : f.titleNew}</DialogTitle>
        </DialogHeader>
        <form ref={formRef} onSubmit={submit} noValidate className="v2-entry-form">
          <Field label={f.name} error={errors.title} required>
            <Input name="title" maxLength={200} autoComplete="off" value={title} onChange={(e) => setTitle(e.target.value)} invalid={Boolean(errors.title)} />
          </Field>
          <Field label={f.company}>
            <Input name="company" maxLength={120} autoComplete="off" value={comp} onChange={(e) => setComp(e.target.value)} />
          </Field>
          <div className="v2-entry-grid">
            <Field label={f.payType}>
              <Select value={payType} onValueChange={(v) => setPayType(v as (typeof PAY_TYPES)[number])} options={payOptions} />
            </Field>
            {payType === "FIXED" && (
              <Field label={f.period}>
                <Select<"MONTH" | "PROJECT"> value={period} onValueChange={setPeriod} options={[{ value: "MONTH", label: wc.pay.MONTH }, { value: "PROJECT", label: wc.pay.PROJECT }]} />
              </Field>
            )}
          </div>
          <div className="v2-entry-grid">
            <Field label={f.rate} error={errors.rate}>
              <Input name="rate" inputMode="decimal" autoComplete="off" value={rate} onChange={(e) => setRate(e.target.value)} invalid={Boolean(errors.rate)} />
            </Field>
            <Field label={f.currency}>
              <Select value={currency} onValueChange={setCurrency} options={currencies.map((x) => ({ value: x, label: x }))} />
            </Field>
          </div>
          <div className="v2-entry-grid">
            <Field label={f.start}>
              <Input type="date" name="start" value={start} max={today} onChange={(e) => setStart(e.target.value)} />
            </Field>
            <Field label={f.status}>
              <Select value={status} onValueChange={(v) => setStatus(v as (typeof WORK_STATUSES)[number])} options={WORK_STATUSES.map((k) => ({ value: k, label: wc.status[k] }))} />
            </Field>
          </div>
          {status === "ENDED" && (
            <Field label={f.end}>
              <Input type="date" name="end" value={end} min={start || undefined} max={today} onChange={(e) => setEnd(e.target.value)} />
            </Field>
          )}
          <Field label={f.notes} error={errors.form}>
            <Textarea name="notes" maxLength={1000} rows={3} value={notes} onChange={(e) => setNotes(e.target.value)} />
          </Field>
          <DialogFooter>
            <Button type="submit" size="lg" block loading={pending}>
              {f.save}
            </Button>
            <Button type="button" variant="ghost" block disabled={pending} onClick={onClose}>
              {f.cancel}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

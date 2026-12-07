"use client";

import * as React from "react";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/app/v2/ui/dialog";
import { Field, Input, Textarea } from "@/components/app/v2/ui/field";
import { Select } from "@/components/app/v2/ui/select";
import { Segmented } from "@/components/app/v2/ui/segmented";
import { Button, useButtonFeedback } from "@/components/app/v2/ui/button";
import { toast } from "@/components/app/v2/ui/toast";
import { focusFirstInvalid } from "@/components/app/v2/ui/field";
import { addEntry, entryNote, updateEntry, type EntryInput } from "@/app/actions/app-finance";
import { parseMoneyInput } from "@/lib/app/format";
import { addDays } from "@/lib/app/calendar";
import { entryDateError, OLDEST_LOG_DAYS, PENDING_AHEAD_DAYS } from "@/lib/app/date-guards";
import type { Movement } from "@/lib/app/money-movements";
import type { MoneyMovementsCopy } from "@/lib/app/copy-money-v2";
import { notifyMoneySaved } from "@/components/app/v2/celebrate/celebrations";
import { Skeleton } from "@/components/app/v2/ui/skeleton";
import { useDelayedFlag } from "@/components/app/v2/hooks/use-delayed-flag";

export type EntryDialogState = { mode: "new" } | { mode: "edit"; row: Movement } | { mode: "copy"; row: Movement };

const CATEGORIES = ["fees", "equipment", "internet", "software", "other"] as const;
type Category = (typeof CATEGORIES)[number];

/** "12,5" (pt/es) or "12.5" (en) for an existing number in the form. */
const localNumber = (n: number, locale: string) => (locale === "en" ? String(n) : String(n).replace(".", ","));

/**
 * New / edit / duplicate a transaction (APP-527). The v1 form rebuilt from library Field/Input/Select (no v1 import):
 * type (new only), date (paid ≤ today, pending ≤ +365 days, ≥ 10 years back: same rules as the server), amount (read by
 * locale, parseMoneyInput) and currency, platform (with suggestions), project, category (expenses), hours and status
 * (income), work (income, when the account has works), note (loaded and decrypted on the server when editing or duplicating,
 * QA M1; the list itself never decrypts notes).
 * Duplicate opens the same fields as a new transaction dated today.
 */
export function EntryDialog({
  state,
  c,
  locale,
  today,
  base,
  currencies,
  platforms,
  works,
  onClose,
  onSaved,
}: {
  state: EntryDialogState;
  c: MoneyMovementsCopy;
  locale: string;
  today: string;
  base: string;
  currencies: string[];
  platforms: string[];
  works: { id: string; title: string; company: string | null }[];
  onClose: () => void;
  /** Called with the saved date, so the list can show the month it landed in. */
  onSaved: (date: string) => void;
}) {
  const f = c.form;
  const row = state.mode === "new" ? null : state.row;
  const [kind, setKind] = React.useState<"INCOME" | "EXPENSE">(row?.kind ?? "INCOME");
  const [status, setStatus] = React.useState<"PAID" | "PENDING">(row?.kind === "INCOME" ? row.status : "PAID");
  const [date, setDate] = React.useState(state.mode === "edit" ? row!.date : today);
  const [amount, setAmount] = React.useState(row ? localNumber(row.amountCents / 100, locale) : "");
  const [currency, setCurrency] = React.useState(row?.currency ?? base);
  const [platform, setPlatform] = React.useState(row?.platform ?? "");
  const [project, setProject] = React.useState(row?.project ?? "");
  const [category, setCategory] = React.useState<Category>(((row?.category as Category) ?? "other") || "other");
  const [hours, setHours] = React.useState(row?.hours != null ? localNumber(row.hours, locale) : "");
  const [workId, setWorkId] = React.useState(row?.workId ?? "");
  // QA M1: the stored note, decrypted on the server when the dialog opens (edit and duplicate), editable.
  const [note, setNote] = React.useState("");
  const [noteReady, setNoteReady] = React.useState(state.mode === "new");
  const showNoteSkel = useDelayedFlag(!noteReady);
  const rowId = row?.id;
  React.useEffect(() => {
    if (!rowId) return;
    let live = true;
    entryNote(rowId)
      .then((r) => {
        if (!live) return;
        if (r.ok) setNote(r.note);
        setNoteReady(true);
      })
      .catch(() => live && setNoteReady(true));
    return () => {
      live = false;
    };
  }, [rowId]);
  const [errors, setErrors] = React.useState<{ amount?: string; hours?: string; date?: string; form?: string }>({});
  const [pending, setPending] = React.useState(false);
  const formRef = React.useRef<HTMLFormElement>(null);
  const listId = React.useId();

  const pendingIncome = kind === "INCOME" && status === "PENDING";
  const minDate = addDays(today, -OLDEST_LOG_DAYS);
  const maxDate = pendingIncome ? addDays(today, PENDING_AHEAD_DAYS) : today;
  const title = state.mode === "edit" ? f.titleEdit : state.mode === "copy" ? f.titleCopy : f.titleNew;
  const errorText = (code: string) => (c.errors as Record<string, string>)[code] ?? c.errors.generic;

  // M12: the save button draws a check before the dialog closes, and shakes on an error.
  const fb = useButtonFeedback();
  const saved = React.useRef(false);
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (saved.current) return; // saved: the check is playing, the dialog is about to close
    const next: typeof errors = {};
    const value = parseMoneyInput(amount, locale);
    if (value == null || value <= 0) next.amount = f.amountInvalid;
    let h: number | null = null;
    if (kind === "INCOME" && hours.trim()) {
      h = parseMoneyInput(hours, locale, { max: 1000 });
      if (h == null) next.hours = f.hoursInvalid;
    }
    const dateErr = entryDateError(date, today, { kind, status });
    if (dateErr) next.date = errorText(dateErr);
    setErrors(next);
    if (Object.keys(next).length) {
      fb.error();
      requestAnimationFrame(() => focusFirstInvalid(formRef.current));
      return;
    }
    const input: EntryInput = {
      kind,
      date,
      platform: platform.trim() || null,
      project: project.trim() || null,
      category: kind === "EXPENSE" ? category : null,
      amount: value!,
      currency,
      hours: kind === "INCOME" ? h : null,
      status: kind === "INCOME" ? status : "PAID",
      workId: kind === "INCOME" ? workId || null : null,
      // Until the stored note has loaded, edit keeps it (undefined); otherwise what is in the field.
      ...(noteReady ? { note: note.trim() || null } : {}),
    };
    setPending(true);
    try {
      const r = state.mode === "edit" ? await updateEntry(row!.id, input) : await addEntry(input);
      if (!r.ok) {
        setErrors(r.error.startsWith("date_") ? { date: errorText(r.error) } : { form: errorText(r.error) });
        fb.error();
        return;
      }
      saved.current = true;
      toast.success(state.mode === "edit" ? f.saved : f.created);
      // APP-535: a paid earning may reach the month's goal (the server decides and dedupes).
      if (input.kind === "INCOME" && input.status === "PAID") notifyMoneySaved();
      onSaved(date);
      fb.success(onClose);
    } catch {
      setErrors({ form: c.undoNetwork });
      fb.error();
    } finally {
      setPending(false);
    }
  };

  return (
    <Dialog
      open
      onOpenChange={(o) => {
        if (o) return;
        fb.cancel(); // closed by hand during the check: no second close later
        onClose();
      }}
    >
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>

        </DialogHeader>
        <form ref={formRef} onSubmit={submit} noValidate className="v2-entry-form">
          {state.mode === "new" && (
            <Field label={f.kind}>
              <Segmented<"INCOME" | "EXPENSE">
                ariaLabel={f.kind}
                block
                value={kind}
                onChange={setKind}
                options={[
                  { value: "INCOME", label: c.income },
                  { value: "EXPENSE", label: c.expense },
                ]}
              />
            </Field>
          )}
          {kind === "INCOME" && (
            <Field label={f.status}>
              <Segmented<"PAID" | "PENDING">
                ariaLabel={f.status}
                block
                value={status}
                onChange={setStatus}
                options={[
                  { value: "PAID", label: f.statusPaid },
                  { value: "PENDING", label: f.statusPending },
                ]}
              />
            </Field>
          )}
          <div className="v2-entry-grid">
            <Field label={f.amount} error={errors.amount} required>
              <Input name="amount" inputMode="decimal" autoComplete="off" value={amount} onChange={(e) => setAmount(e.target.value)} invalid={Boolean(errors.amount)} />
            </Field>
            <Field label={f.currency}>
              <Select value={currency} onValueChange={setCurrency} options={currencies.map((x) => ({ value: x, label: x }))} />
            </Field>
          </div>
          <Field label={f.date} error={errors.date} required>
            <Input type="date" name="date" value={date} min={minDate} max={maxDate} onChange={(e) => setDate(e.target.value)} invalid={Boolean(errors.date)} />
          </Field>
          <Field label={f.platform}>
            <Input name="platform" maxLength={80} autoComplete="off" list={listId} value={platform} onChange={(e) => setPlatform(e.target.value)} />
          </Field>
          <datalist id={listId}>
            {platforms.map((p) => (
              <option key={p} value={p} />
            ))}
          </datalist>
          {kind === "EXPENSE" ? (
            <Field label={f.category}>
              <Select<Category> value={category} onValueChange={setCategory} options={CATEGORIES.map((k) => ({ value: k, label: c.categories[k] }))} />
            </Field>
          ) : (
            <Field label={f.hours} hint={f.hoursHint} error={errors.hours}>
              <Input name="hours" inputMode="decimal" autoComplete="off" value={hours} onChange={(e) => setHours(e.target.value)} invalid={Boolean(errors.hours)} />
            </Field>
          )}
          <Field label={f.project}>
            <Input name="project" maxLength={120} autoComplete="off" value={project} onChange={(e) => setProject(e.target.value)} />
          </Field>
          <Field label={f.note} hint={f.noteHint}>
            {showNoteSkel ? <Skeleton height={64} radius={10} /> : <Textarea name="note" maxLength={500} rows={2} value={note} disabled={!noteReady} aria-busy={!noteReady || undefined} onChange={(e) => setNote(e.target.value)} />}
          </Field>
          {kind === "INCOME" && works.length > 0 && (
            <Field label={f.work}>
              <Select
                value={workId || "none"}
                onValueChange={(v) => setWorkId(v === "none" ? "" : v)}
                options={[{ value: "none", label: f.noWork }, ...works.map((w) => ({ value: w.id, label: w.company ? `${w.title} · ${w.company}` : w.title }))]}
              />
            </Field>
          )}
          {errors.form && (
            <p className="v2-meta text-v2-danger" role="alert">
              {errors.form}
            </p>
          )}
          <DialogFooter>
            <Button type="submit" size="lg" block loading={pending} {...fb.bind}>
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

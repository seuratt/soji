"use client";

import { parseMoneyInput } from "@/lib/app/format";
import { useParams } from "next/navigation";
import * as React from "react";
import { Button } from "@/components/app/v2/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/app/v2/ui/dialog";
import { Field, Input, Textarea } from "@/components/app/v2/ui/field";
import { Select } from "@/components/app/v2/ui/select";
import { FX_CURRENCIES } from "@/lib/app/fx";
import { PAY_CADENCES } from "@/lib/app/platforms";
import type { APPLICATIONS_COPY } from "@/lib/app/copy-applications";

type C = (typeof APPLICATIONS_COPY)["en"];
export const NOTE_MAX = 5000;

/** Note of an application (⋯ → Nota): one Textarea, saved with the existing `updateApplication`. */
export function NoteDialog({
  open,
  onOpenChange,
  c,
  title,
  initial,
  onSave,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  c: C;
  title: string;
  initial: string;
  onSave: (text: string) => Promise<boolean>;
}) {
  // The screen remounts the dialog per application (`key`), so the text starts from that application's note.
  const [text, setText] = React.useState(initial);
  const [pending, setPending] = React.useState(false);
  const t = c.v2.noteDialog;
  const tooLong = text.length > NOTE_MAX;
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t.title}</DialogTitle>
          <DialogDescription>{title}</DialogDescription>
        </DialogHeader>
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            if (tooLong || pending) return;
            setPending(true);
            const ok = await onSave(text);
            setPending(false);
            if (ok) onOpenChange(false);
          }}
        >
          <Field label={t.title} hint={t.hint} error={tooLong ? t.tooLong : undefined}>
            <Textarea value={text} rows={6} onChange={(e) => setText(e.target.value)} data-v2-autofocus />
          </Field>
          <DialogFooter>
            <Button type="submit" size="lg" block loading={pending}>
              {t.save}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export type HiredValues = { rate: number | null; currency: string; payType: "HOURLY" | "TASK"; payCadence: (typeof PAY_CADENCES)[number] | null; payDay: string | null };

/**
 * The "hired" moment (council 2026-11-18), v2: right after a move to A trabalhar, ask once for the rate and payday.
 * Same fields and action (`setupHired`) as v1; "Mais tarde" closes without saving.
 */
export function HiredDialog({
  open,
  onOpenChange,
  c,
  cadences,
  onSave,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  c: C["hired"];
  cadences: Record<(typeof PAY_CADENCES)[number], string>;
  onSave: (v: HiredValues) => Promise<boolean>;
}) {
  // APP-526 QA I1: amounts are read by locale ("1.500" in pt = 1500).
  const locale = String(useParams<{ locale?: string }>()?.locale ?? "pt");
  const [rate, setRate] = React.useState("");
  const [currency, setCurrency] = React.useState("USD");
  const [payType, setPayType] = React.useState<"HOURLY" | "TASK">("HOURLY");
  const [cadence, setCadence] = React.useState<(typeof PAY_CADENCES)[number] | "none">("weekly");
  const [payDay, setPayDay] = React.useState("");
  const [pending, setPending] = React.useState(false);
  const n = parseMoneyInput(rate, locale) ?? NaN;
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{c.title}</DialogTitle>
          <DialogDescription>{c.body}</DialogDescription>
        </DialogHeader>
        <form
          className="flex flex-col gap-3"
          onSubmit={async (e) => {
            e.preventDefault();
            if (pending) return;
            setPending(true);
            const ok = await onSave({
              rate: rate.trim() && Number.isFinite(n) && n >= 0 ? n : null,
              currency,
              payType,
              payCadence: cadence === "none" ? null : cadence,
              payDay: payDay.trim() || null,
            });
            setPending(false);
            if (ok) onOpenChange(false);
          }}
        >
          <div className="grid grid-cols-[minmax(0,1fr)_120px] gap-3">
            <Field label={c.rate}>
              <Input inputMode="decimal" value={rate} onChange={(e) => setRate(e.target.value)} placeholder="25" data-v2-autofocus />
            </Field>
            <Field label={c.currency}>
              <Select value={currency} onValueChange={setCurrency} options={FX_CURRENCIES.map((x) => ({ value: x, label: x }))} />
            </Field>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Field label={c.payType}>
              <Select value={payType} onValueChange={(v) => setPayType(v as "HOURLY" | "TASK")} options={[{ value: "HOURLY", label: c.hourly }, { value: "TASK", label: c.task }]} />
            </Field>
            <Field label={c.cadence}>
              <Select
                value={cadence}
                onValueChange={(v) => setCadence(v as (typeof PAY_CADENCES)[number] | "none")}
                options={[{ value: "none", label: "—" }, ...PAY_CADENCES.map((x) => ({ value: x, label: cadences[x] }))]}
              />
            </Field>
          </div>
          <Field label={c.payDay} hint={c.payDayHint}>
            <Input value={payDay} maxLength={40} onChange={(e) => setPayDay(e.target.value)} />
          </Field>
          <DialogFooter>
            <Button type="button" variant="ghost" onClick={() => onOpenChange(false)}>
              {c.skip}
            </Button>
            <Button type="submit" loading={pending}>
              {c.save}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

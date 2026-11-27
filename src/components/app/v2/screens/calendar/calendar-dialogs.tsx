"use client";

import * as React from "react";
import { ExternalLink, Plus, Trash2 } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/app/v2/ui/dialog";
import { Button } from "@/components/app/v2/ui/button";
import { Field, Input, Textarea } from "@/components/app/v2/ui/field";
import { Select } from "@/components/app/v2/ui/select";
import { Segmented } from "@/components/app/v2/ui/segmented";
import { Checkbox } from "@/components/app/v2/ui/checkbox";
import { List } from "@/components/app/v2/ui/list";
import { Row } from "@/components/app/v2/ui/row";
import { toast } from "@/components/app/v2/ui/toast";
import { createReminders, deleteCategory, rotateCalendarLink, saveCategory, updateReminder, type ReminderInput } from "@/app/actions/app-reminders";
import { PRESETS, presetOf, type PresetKey, type Unit } from "@/lib/app/reminders/engine";
import { PALETTE, TEMPLATES, type PaletteKey, type Template } from "@/lib/app/reminders/templates";
import { leadOf, type SeriesRowV2 } from "@/lib/app/calendar-v2";
import { reminderDateOk } from "@/lib/app/date-guards";
import { REMINDER_LIMIT } from "@/lib/app/reminders/schema";
import type { CalendarCopy } from "@/lib/app/copy-calendar";
import type { SecondaryV2Copy } from "@/lib/app/copy-secondary-v2";

type C = CalendarCopy;
type V = SecondaryV2Copy["calendar"];
export type Category = { id: string; name: string; color: string };
export type FormState = { series?: SeriesRowV2; occKey?: string; draft?: Partial<SeriesRowV2>; extra?: Partial<SeriesRowV2>[] };

/** Select value for "no category" (Radix items cannot use an empty string). */
const NONE = "__none";
const isDay = (s: string) => /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(`${s}T00:00:00Z`));
const isHm = (s: string) => /^([01]\d|2[0-3]):[0-5]\d$/.test(s);

/**
 * New / edit reminder (APP-532 part A): the v1 form rebuilt with library controls. Same input, same server actions
 * (`createReminders`, `updateReminder` with the series or one occurrence). Errors sit next to their field.
 */
export function ReminderDialog({ c, v, locale, categories, state, today, onClose, onSaved, onDelete }: { c: C; v: V; locale: string; categories: Category[]; state: FormState; today: string; onClose: () => void; onSaved: () => void; onDelete: (s: SeriesRowV2) => void }) {
  const f = c.form;
  const base: Partial<SeriesRowV2> = state.series ?? state.draft ?? {};
  const [title, setTitle] = React.useState(base.title ?? "");
  const [notes, setNotes] = React.useState(base.notes ?? "");
  const [categoryId, setCategoryId] = React.useState(base.categoryId ?? "");
  const [date, setDate] = React.useState(state.occKey ?? base.startDate ?? today);
  const [allDay, setAllDay] = React.useState(!base.time);
  const [time, setTime] = React.useState(base.time ?? "09:00");
  const initialPreset = presetOf({ unit: (base.unit as Unit) ?? "NONE", interval: base.interval ?? 1, byMonths: base.byMonths ?? null });
  const [preset, setPreset] = React.useState<PresetKey | "custom">(base.unit ? initialPreset : "once");
  const [unit, setUnit] = React.useState<Unit>(base.unit && base.unit !== "NONE" ? base.unit : "DAY");
  const [interval, setInterval] = React.useState(String(base.interval ?? 1));
  const [byMonths, setByMonths] = React.useState<number[]>(base.byMonths ?? []);
  const [lastDay, setLastDay] = React.useState(base.monthDay === -1);
  const [ends, setEnds] = React.useState<"never" | "on" | "after">(base.endDate ? "on" : base.count ? "after" : "never");
  const [endDate, setEndDate] = React.useState(base.endDate ?? "");
  const [count, setCount] = React.useState(String(base.count ?? 10));
  const [leadDays, setLeadDays] = React.useState<0 | 1 | 3 | 7>(leadOf(base.leadDays));
  const [email, setEmail] = React.useState(base.email ?? true);
  const [scope, setScope] = React.useState<"occurrence" | "series">(state.occKey && state.series && state.series.unit !== "NONE" ? "occurrence" : "series");
  const [errors, setErrors] = React.useState<Partial<Record<"title" | "date" | "time" | "interval" | "end" | "server", string>>>({});
  const [pending, start] = React.useTransition();
  const editing = !!state.series;
  const recurringEdit = editing && state.series!.unit !== "NONE";
  const onlyThis = recurringEdit && scope === "occurrence";
  const n = (s: string, min: number, max: number) => {
    const v = Number(s);
    return Number.isInteger(v) && v >= min && v <= max ? v : null;
  };
  const repeat = preset === "custom" ? { unit, interval: n(interval, 1, 365) ?? 1 } : PRESETS[preset];
  const monthly = repeat.unit === "MONTH" || repeat.unit === "YEAR";
  const oneOff = onlyThis || repeat.unit === "NONE";
  const intl = locale === "pt" ? "pt-PT" : locale === "es" ? "es-ES" : "en-GB";
  const monthName = (m: number) => new Intl.DateTimeFormat(intl, { month: "short", timeZone: "UTC" }).format(new Date(Date.UTC(2026, m - 1, 15))).replace(".", "");

  const input = (): ReminderInput => ({
    title: title.trim(),
    notes: notes.trim() || null,
    categoryId: categoryId || null,
    // Editing the whole series keeps its first date unless the person changed it on the first occurrence.
    startDate: editing && !onlyThis ? (state.occKey && date === state.occKey ? state.series!.startDate : date) : date,
    time: allDay ? null : time,
    unit: repeat.unit,
    interval: repeat.interval,
    byMonths: monthly && byMonths.length ? byMonths : null,
    monthDay: monthly ? (lastDay ? -1 : base.monthDay && base.monthDay > 0 ? base.monthDay : Number(date.slice(8, 10))) : null,
    endDate: repeat.unit !== "NONE" && ends === "on" && endDate ? endDate : null,
    count: repeat.unit !== "NONE" && ends === "after" ? (n(count, 1, 1000) ?? 1) : null,
    leadDays,
    email,
    templateKey: base.templateKey ?? null,
    sourceUrl: base.sourceUrl ?? null,
  });

  const save = (e: React.FormEvent) => {
    e.preventDefault();
    const next: typeof errors = {};
    if (!title.trim()) next.title = f.errors.title;
    if (!isDay(date)) next.date = f.errors.date;
    // APP-532 A QA I1, same rule as the server (date-guards `reminderDateOk`): a one-off reminder is for today or later
    // in the account's time zone. Only checked when creating, or when an edit moves the date.
    else if (oneOff && (!editing || date !== (state.occKey ?? base.startDate)) && !reminderDateOk(date, today)) next.date = v.datePast;
    if (!allDay && !isHm(time)) next.time = f.errors.time;
    if (!onlyThis && preset === "custom" && n(interval, 1, 365) == null) next.interval = f.errors.interval;
    if (!onlyThis && repeat.unit !== "NONE" && ends === "on" && (!isDay(endDate) || endDate < date)) next.end = f.errors.date;
    if (!onlyThis && repeat.unit !== "NONE" && ends === "after" && n(count, 1, 1000) == null) next.end = f.errors.interval;
    setErrors(next);
    if (Object.keys(next).length) return;
    start(async () => {
      const i = input();
      let r: Awaited<ReturnType<typeof createReminders>>;
      try {
        r = editing
          ? await updateReminder(state.series!.id, i, onlyThis ? { kind: "occurrence", occKey: state.occKey! } : { kind: "series" })
          : await createReminders([i, ...(state.extra ?? []).map((x) => ({ ...i, startDate: x.startDate!, unit: (x.unit as Unit) ?? i.unit, interval: x.interval ?? 1, byMonths: x.byMonths ?? null, monthDay: x.monthDay ?? null }))]);
      } catch {
        // Only a network failure offers "try again" (QA I1).
        return void setErrors({ server: v.network });
      }
      if (!r.ok) {
        if (r.error === "date_past") return void setErrors({ date: v.datePast });
        if (r.error === "limit") return void setErrors({ server: v.limit.replace("{n}", String(REMINDER_LIMIT)) });
        if (r.error === "invalid") return void setErrors({ server: v.invalid });
        return void setErrors({ server: f.errors.server });
      }
      onSaved();
    });
  };

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent initialFocus="field">
        <form onSubmit={save} noValidate className="v2-form-stack">
          <DialogHeader closeLabel={f.cancel}>
            <DialogTitle>{editing ? f.editTitle : f.newTitle}</DialogTitle>
            {base.sourceUrl && <DialogDescription>{f.disclaimer}</DialogDescription>}
          </DialogHeader>
          {recurringEdit && (
            <div className="v2-field-like">
              <span className="v2-label">{f.scopeTitle}</span>
              <Segmented
                ariaLabel={f.scopeTitle}
                value={scope}
                onChange={setScope}
                options={[
                  { value: "occurrence", label: f.scopeThis },
                  { value: "series", label: f.scopeSeries },
                ]}
              />
            </div>
          )}
          <Field label={f.title} id="rem-title" required error={errors.title}>
            <Input data-v2-autofocus value={title} maxLength={140} placeholder={f.titlePh} onChange={(e) => setTitle(e.target.value)} />
          </Field>
          {!onlyThis && (
            <Field label={f.category} id="rem-cat">
              <Select value={categoryId || NONE} onValueChange={(x) => setCategoryId(x === NONE ? "" : x)} options={[{ value: NONE, label: f.none }, ...categories.map((x) => ({ value: x.id, label: x.name }))]} />
            </Field>
          )}
          <div className="v2-form-grid">
            <Field label={f.date} id="rem-date" required error={errors.date}>
              <Input type="date" value={date} min={oneOff && !editing ? today : undefined} onChange={(e) => setDate(e.target.value)} />
            </Field>
            <Field label={f.time} id="rem-time" error={errors.time} disabled={allDay}>
              <Input type="time" value={time} onChange={(e) => setTime(e.target.value)} />
            </Field>
          </div>
          <Checkbox label={f.allDay} checked={allDay} onCheckedChange={(x) => setAllDay(x === true)} />
          {!onlyThis && (
            <>
              <Field label={f.repeat} id="rem-repeat">
                <Select value={preset} onValueChange={(p) => setPreset(p as PresetKey | "custom")} options={(Object.keys(f.presets) as (keyof typeof f.presets)[]).map((k) => ({ value: k, label: f.presets[k] }))} />
              </Field>
              {preset === "custom" && (
                <div className="v2-form-grid">
                  <Field label={f.every} id="rem-interval" error={errors.interval}>
                    <Input inputMode="numeric" value={interval} onChange={(e) => setInterval(e.target.value)} />
                  </Field>
                  <Field label={f.units[unit === "NONE" ? "DAY" : unit]} id="rem-unit">
                    <Select value={unit} onValueChange={(u) => setUnit(u as Unit)} options={(["DAY", "WEEK", "MONTH", "YEAR"] as const).map((u) => ({ value: u, label: f.units[u] }))} />
                  </Field>
                </div>
              )}
              {monthly && (
                <fieldset className="v2-cal-months">
                  <Checkbox label={f.lastDay} checked={lastDay} onCheckedChange={(x) => setLastDay(x === true)} />
                  <legend className="v2-label">{f.onlyMonths}</legend>
                  <div className="v2-cal-month-grid">
                    {Array.from({ length: 12 }, (_, i) => i + 1).map((mm) => (
                      <Checkbox key={mm} label={monthName(mm)} checked={byMonths.includes(mm)} onCheckedChange={() => setByMonths((v) => (v.includes(mm) ? v.filter((x) => x !== mm) : [...v, mm]))} />
                    ))}
                  </div>
                </fieldset>
              )}
              {repeat.unit !== "NONE" && (
                <div className="v2-form-grid">
                  <Field label={f.ends} id="rem-ends">
                    <Select
                      value={ends}
                      onValueChange={(x) => setEnds(x as typeof ends)}
                      options={[
                        { value: "never", label: f.endsNever },
                        { value: "on", label: f.endsOn },
                        { value: "after", label: f.endsAfter },
                      ]}
                    />
                  </Field>
                  {ends === "on" && (
                    <Field label={f.endsOn} id="rem-end-date" error={errors.end}>
                      <Input type="date" value={endDate} min={date} onChange={(e) => setEndDate(e.target.value)} />
                    </Field>
                  )}
                  {ends === "after" && (
                    <Field label={f.times} id="rem-count" error={errors.end}>
                      <Input inputMode="numeric" value={count} onChange={(e) => setCount(e.target.value)} />
                    </Field>
                  )}
                </div>
              )}
              <Field label={f.lead} id="rem-lead">
                <Select value={String(leadDays)} onValueChange={(d) => setLeadDays(leadOf(Number(d)))} options={([0, 1, 3, 7] as const).map((d) => ({ value: String(d), label: f.leadOpts[d] }))} />
              </Field>
              <Checkbox label={f.email} checked={email} onCheckedChange={(x) => setEmail(x === true)} />
              <Field label={f.notes} id="rem-notes">
                <Textarea value={notes} maxLength={1000} rows={3} onChange={(e) => setNotes(e.target.value)} />
              </Field>
            </>
          )}
          {base.sourceUrl && (
            <a href={base.sourceUrl} target="_blank" rel="noopener noreferrer" className="v2-cal-source">
              {f.source}
              <ExternalLink aria-hidden="true" />
            </a>
          )}
          <p role="alert" className="v2-cal-error">
            {errors.server ?? ""}
          </p>
          <DialogFooter>
            {editing && (
              <Button type="button" variant="ghost" className="v2-cal-delete" disabled={pending} onClick={() => onDelete(state.series!)}>
                <Trash2 aria-hidden="true" />
                {f.delete}
              </Button>
            )}
            <Button type="button" variant="secondary" onClick={onClose}>
              {f.cancel}
            </Button>
            <Button type="submit" loading={pending}>
              {f.save}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

/** Reminder templates: suggested for the person's country, or all; picking one fills the form. */
export function TemplatesDialog({ c, locale, country, onClose, onPick }: { c: C; locale: string; country: string | null; onClose: () => void; onPick: (t: Template) => void }) {
  const t = c.tplDialog;
  const L = (["en", "pt", "es"].includes(locale) ? locale : "en") as "en" | "pt" | "es";
  const known = !!country && ["PT", "ES", "BR", "US"].includes(country);
  const [tab, setTab] = React.useState<"mine" | "all">(known ? "mine" : "all");
  const list = tab === "mine" ? TEMPLATES.filter((x) => x.country === "ALL" || x.country === country) : TEMPLATES;
  const groups = ["ALL", "PT", "ES", "BR", "US"].map((g) => ({ g, items: list.filter((x) => x.country === g) })).filter((x) => x.items.length);
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent wide>
        <DialogHeader closeLabel={c.form.cancel}>
          <DialogTitle>{t.title}</DialogTitle>
          <DialogDescription>{t.intro}</DialogDescription>
        </DialogHeader>
        <div className="v2-form-stack">
          <Segmented
            ariaLabel={t.title}
            value={tab}
            onChange={setTab}
            options={[
              { value: "mine", label: t.suggested },
              { value: "all", label: t.all },
            ]}
          />
          {groups.map(({ g, items }) => (
            <section key={g} className="v2-cal-tpl-group">
              <h3 className="v2-caption v2-help-group-h">{g === "ALL" ? t.generic : t.countries[g as "PT"]}</h3>
              <List>
                {items.map((x) => (
                  <Row key={x.key} title={x.title[L]} meta={x.note[L]} actionLabel={t.add} onClick={() => onPick(x)} chevron />
                ))}
              </List>
            </section>
          ))}
          <p className="v2-caption">{c.form.disclaimer}</p>
        </div>
      </DialogContent>
    </Dialog>
  );
}

/** Categories: name + colour per row, saved one row at a time (same actions as v1). */
export function CategoriesDialog({ c, v, categories, onClose, onChanged }: { c: C; v: V; categories: Category[]; onClose: () => void; onChanged: () => void }) {
  const t = c.catDialog;
  const [rows, setRows] = React.useState(categories.map((x) => ({ ...x })));
  const [pending, start] = React.useTransition();
  const set = (idx: number, patch: Partial<Category>) => setRows((r) => r.map((x, i) => (i === idx ? { ...x, ...patch } : x)));
  const save = (r: Category) =>
    start(async () => {
      const res = await saveCategory({ id: r.id || null, name: r.name.trim(), color: r.color });
      if (!res.ok) toast.error(c.form.errors.server);
      onChanged();
    });
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent>
        <DialogHeader closeLabel={c.form.cancel}>
          <DialogTitle>{t.title}</DialogTitle>
          <DialogDescription>{t.inUse}</DialogDescription>
        </DialogHeader>
        <ul className="v2-cal-cats">
          {rows.map((r, idx) => (
            <li key={r.id || `new-${idx}`} className="v2-cal-cat">
              <Field label={t.name} id={`cat-${idx}`}>
                <Input value={r.name} maxLength={60} onChange={(e) => set(idx, { name: e.target.value })} />
              </Field>
              <div className="v2-field-like">
                <span className="v2-label" id={`cat-${idx}-c`}>
                  {t.color}
                </span>
                <div className="v2-swatches" role="radiogroup" aria-labelledby={`cat-${idx}-c`}>
                  {PALETTE.map((p) => (
                    <button key={p} type="button" role="radio" aria-checked={r.color === p} aria-label={v.colors[p as PaletteKey]} className={`v2-swatch v2-swatch--${p}`} onClick={() => set(idx, { color: p })} />
                  ))}
                </div>
              </div>
              <div className="v2-cal-cat-actions">
                <Button size="sm" variant="secondary" loading={pending} disabledReason={r.name.trim() ? undefined : c.form.errors.title} reasonPlacement="tooltip" onClick={() => save(r)}>
                  {t.save}
                </Button>
                {r.id && (
                  <Button
                    variant="icon"
                    aria-label={`${t.delete} · ${r.name}`}
                    disabled={pending}
                    onClick={() =>
                      start(async () => {
                        await deleteCategory(r.id);
                        onChanged();
                      })
                    }
                  >
                    <Trash2 aria-hidden="true" />
                  </Button>
                )}
              </div>
            </li>
          ))}
        </ul>
        <DialogFooter>
          <Button variant="secondary" onClick={() => setRows((v2) => [...v2, { id: "", name: "", color: "indigo" }])}>
            <Plus aria-hidden="true" />
            {t.add}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/** Private ICS link to subscribe in Google / Apple / Outlook. */
export function IcsDialog({ c, url, onClose }: { c: C; url: string | null; onClose: () => void }) {
  const t = c.ics;
  const [link, setLink] = React.useState(url);
  const [pending, start] = React.useTransition();
  const make = () =>
    start(async () => {
      const r = await rotateCalendarLink();
      if (r.ok && r.url) setLink(r.url);
      else toast.error(c.form.errors.server);
    });
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent>
        <DialogHeader closeLabel={c.form.cancel}>
          <DialogTitle>{t.title}</DialogTitle>
          <DialogDescription>{t.body}</DialogDescription>
        </DialogHeader>
        {link ? (
          <div className="v2-form-stack">
            <Field label={t.title} id="ics-link">
              <Input readOnly value={link} onFocus={(e) => e.currentTarget.select()} />
            </Field>
            <DialogFooter>
              <Button variant="ghost" loading={pending} onClick={make}>
                {t.regenerate}
              </Button>
              <Button onClick={() => navigator.clipboard.writeText(link).then(() => toast.success(t.copied))}>{t.copy}</Button>
            </DialogFooter>
          </div>
        ) : (
          <DialogFooter>
            <Button loading={pending} onClick={make}>
              {t.create}
            </Button>
          </DialogFooter>
        )}
      </DialogContent>
    </Dialog>
  );
}

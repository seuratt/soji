"use client";

import * as React from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { Lock, CircleAlert } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "../ui/dialog";
import { Segmented } from "../ui/segmented";
import { Field, Input } from "../ui/field";
import { Select } from "../ui/select";
import { Combobox, type ComboboxOption } from "../ui/combobox";
import { Button, useButtonFeedback } from "../ui/button";
import { useUndoable } from "../hooks/use-undoable";
import { useAppWidth } from "../hooks/use-app-width";
import { CAPTURE_COPY } from "@/lib/app/copy-capture";
import { appLocale, appPath } from "@/lib/app/copy";
import { fmtHours } from "@/lib/app/format";
import { parseHours } from "@/lib/app/platforms";
import { captureContext, captureGoal, captureSojiJobs, captureTechJobs, type CaptureContext, type CaptureJob } from "@/app/actions/app-capture";
import { addEntry, deleteEntry } from "@/app/actions/app-finance";
import { deleteSession, logSession } from "@/app/actions/app-platforms";
import { createApplication, deleteApplication } from "@/app/actions/app-applications";
import { createReminders, deleteReminder } from "@/app/actions/app-reminders";
import { addDays, CAPTURE_TYPES, crossedGoal, dateError, errorKey, lockReason, maxDate, nextMonday, parseAmount, resolveType, type CaptureType } from "./capture-logic";
import { comboboxMatches } from "../ui/combobox";
import { Skeleton } from "../ui/skeleton";

/**
 * Quick capture dialog (APP-513, PLANO §8 F1): one door to log an earning, hours, an application or a reminder from any
 * screen. Writes only through the existing actions; "Desfazer" calls their delete action. Fires `capture:saved`
 * (`{ type, crossedGoal }`) on window after every save (APP-535 celebration, metrics).
 */
/** `what`: the reminder text, filled in (APP-519: "Lembrete" on an application row, "Seguimento: <vaga>"). */
export type CapturePreset = { platform?: string; workId?: string; what?: string };
export const CAPTURE_SAVED_EVENT = "capture:saved";
const LAST_TYPE_KEY = "soji.capture.lastType";

type Form = {
  platform: string;
  amount: string;
  currency: string;
  date: string;
  workId: string;
  status: "PAID" | "PENDING";
  target: string;
  targetWorkId: string;
  hours: string;
  job: string;
  jobSlug: string;
  company: string;
  appStatus: "SAVED" | "APPLIED";
  what: string;
  remDate: string;
  remTime: string;
  /** The person changed the date (then a fresh context never replaces it). */
  dateTouched: boolean;
  remDateTouched: boolean;
};
type Errors = Partial<Record<"platform" | "amount" | "target" | "hours" | "job" | "what" | "date", string>>;

const emptyForm = (today: string): Form => ({
  platform: "", amount: "", currency: "", date: today, workId: "", status: "PAID", target: "", targetWorkId: "", hours: "",
  job: "", jobSlug: "", company: "", appStatus: "SAVED", what: "", remDate: today, remTime: "", dateTouched: false, remDateTouched: false,
});

export function readLastType(): string | null {
  try {
    return window.localStorage.getItem(LAST_TYPE_KEY);
  } catch {
    return null;
  }
}
function writeLastType(t: CaptureType) {
  try {
    window.localStorage.setItem(LAST_TYPE_KEY, t);
  } catch {
    /* private mode: fine */
  }
}

export function CaptureDialog({ open, onOpenChange, type, asked = false, onTypeChange, preset }: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  type: CaptureType;
  /** true when a screen asked for this type (it then stays even if locked, to explain the lock). */
  asked?: boolean;
  onTypeChange: (t: CaptureType) => void;
  preset?: CapturePreset;
}) {
  const params = useParams<{ locale?: string }>();
  const locale = appLocale(params?.locale);
  const c = CAPTURE_COPY[locale];
  const router = useRouter();
  const run = useUndoable();
  const wide = useAppWidth() === "wide";
  const [ctx, setCtx] = React.useState<CaptureContext | null>(null);
  // No date until the account context arrives: "today" is the account's time zone, never the browser's UTC (QA R1).
  const [form, setForm] = React.useState<Form>(() => emptyForm(""));
  const [errors, setErrors] = React.useState<Errors>({});
  const [serverError, setServerError] = React.useState<string | null>(null);
  const [saving, setSaving] = React.useState(false);
  const [sojiJobs, setSojiJobs] = React.useState<CaptureJob[]>([]);

  // Fresh context on every open (plan, limits, platforms, goal); the form keeps what was typed until a save succeeds.
  React.useEffect(() => {
    if (!open) return;
    let alive = true;
    void captureContext().then((r) => {
      if (!alive || !r.ok) return;
      setCtx(r);
      const shown = resolveType(type, asked, r);
      if (shown !== type) onTypeChange(shown);
      setForm((f) => ({
        ...f,
        currency: f.currency || r.lastCurrency,
        date: f.dateTouched ? f.date : r.today,
        remDate: f.remDateTouched ? f.remDate : r.today,
        platform: preset?.platform ?? f.platform,
        target: preset?.platform ?? f.target,
        workId: preset?.workId ?? f.workId,
        targetWorkId: preset?.workId ?? f.targetWorkId,
        what: preset?.what ?? f.what,
      }));
    });
    return () => {
      alive = false;
    };
    // Only on open: the type and `asked` are read as they were when the dialog opened.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, preset?.platform, preset?.workId, preset?.what]);

  // SOJI jobs once per open, when the application type is in use.
  React.useEffect(() => {
    if (!open || type !== "candidatura" || sojiJobs.length) return;
    void captureSojiJobs(locale).then(setSojiJobs);
  }, [open, type, locale, sojiJobs.length]);

  // Tech & Startups: server search, debounced. Results are kept with the query they answer, so nothing is set
  // synchronously in the effect: what shows is derived from the current text.
  const techQuery = type === "candidatura" && !form.jobSlug && form.job.trim().length >= 2 ? form.job.trim() : "";
  const [tech, setTech] = React.useState<{ q: string; rows: CaptureJob[] }>({ q: "", rows: [] });
  React.useEffect(() => {
    if (!techQuery) return;
    const t = setTimeout(() => {
      void captureTechJobs(techQuery).then((rows) => setTech({ q: techQuery, rows }));
    }, 250);
    return () => clearTimeout(t);
  }, [techQuery]);
  const techJobs = techQuery && tech.q === techQuery ? tech.rows : [];
  const techLoading = Boolean(techQuery) && tech.q !== techQuery;

  // Editing a field clears its own error at once (the message never lingers next to a fixed value).
  const ERROR_OF: Partial<Record<keyof Form, keyof Errors>> = { platform: "platform", amount: "amount", target: "target", hours: "hours", job: "job", what: "what", date: "date", remDate: "date" };
  const clearError = (k: keyof Form) => {
    const e = ERROR_OF[k];
    if (e) setErrors((x) => (x[e] ? { ...x, [e]: undefined } : x));
    setServerError(null);
  };
  // Closing forgets the context, so the next open shows the skeleton and re-reads plan and limits.
  // M12: after a save the button draws its check, then `done` closes the dialog (pendingDone; a second submit meanwhile
  // is ignored).
  const fb = useButtonFeedback();
  const pendingDone = React.useRef<(() => void) | null>(null);
  const flushDone = () => {
    const f = pendingDone.current;
    pendingDone.current = null;
    f?.();
  };
  const changeOpen = (o: boolean) => {
    // Closed by hand while the save check plays: drop the scheduled close (it would shut a dialog reopened meanwhile)
    // and finish the saved entry's work now.
    if (!o && pendingDone.current) {
      fb.cancel();
      flushDone();
      return;
    }
    if (!o) setCtx(null);
    onOpenChange(o);
  };

  const set = <K extends keyof Form>(k: K, v: Form[K]) => {
    setForm((f) => ({ ...f, [k]: v, ...(k === "date" ? { dateTouched: true } : k === "remDate" ? { remDateTouched: true } : {}) }));
    clearError(k);
  };
  const lock = lockReason(type, ctx);
  const today = ctx?.today ?? "";

  const changeType = (t: CaptureType) => {
    onTypeChange(t);
    writeLastType(t);
    setErrors({});
    setServerError(null);
  };

  // ---------- options ----------
  const platformOptions: ComboboxOption[] = (ctx?.platforms ?? []).map((p) => ({ value: p, label: p }));
  const worksFor = (platform: string) => (ctx?.works ?? []).filter((w) => !platform || !w.platform || w.platform.toLowerCase() === platform.trim().toLowerCase());
  const targetOptions: ComboboxOption[] = [
    ...(ctx?.works ?? []).map((w) => ({ value: `w:${w.id}`, label: w.platform ? `${w.title} · ${w.platform}` : w.title, group: c.horas.worksGroup })),
    ...(ctx?.platforms ?? []).map((p) => ({ value: `p:${p}`, label: p, group: c.horas.platformsGroup })),
  ];
  const jobOptions: ComboboxOption[] = [
    ...sojiJobs.map((j) => ({ value: j.slug, label: j.title, description: j.company, group: c.candidatura.sojiGroup })),
    ...techJobs.map((j) => ({ value: j.slug, label: j.title, description: j.company, group: c.candidatura.techGroup })),
  ];

  // ---------- validation ----------
  function validate(): Errors {
    const e: Errors = {};
    if (type === "ganho") {
      if (!form.platform.trim()) e.platform = c.errors.required;
      if (parseAmount(form.amount, locale) == null) e.amount = c.errors.amount;
    } else if (type === "horas") {
      if (!form.target.trim()) e.target = c.errors.required;
      if (parseHours(form.hours) == null) e.hours = c.errors.hours;
    } else if (type === "candidatura") {
      if (!form.job.trim()) e.job = c.errors.required;
    } else {
      if (!form.what.trim()) e.what = c.errors.required;
    }
    if (type !== "candidatura") {
      const d = dateError(type, type === "lembrete" ? form.remDate : form.date, today, form.status);
      if (d) e.date = c.errors[d];
    }
    return e;
  }

  const done = (t: CaptureType, gotGoal: boolean) => {
    changeOpen(false);
    setForm((f) => ({ ...emptyForm(today), currency: f.currency }));
    setErrors({});
    router.refresh();
    window.dispatchEvent(new CustomEvent(CAPTURE_SAVED_EVENT, { detail: { type: t, crossedGoal: gotGoal } }));
  };

  /**
   * The write runs here (so a failure keeps the dialog open with the message at the top and "Tentar outra vez"); only
   * after it succeeds does `useUndoable` show the toast whose "Desfazer" calls the delete action.
   */
  async function save() {
    if (lock || saving || pendingDone.current) return;
    const e = validate();
    setErrors(e);
    if (Object.keys(e).length) {
      fb.error();
      document.getElementById(`cap-${Object.keys(e)[0]}`)?.focus();
      return;
    }
    setSaving(true);
    setServerError(null);
    try {
      let result: { ok: true; id?: string } | { ok: false; error: string };
      let undo: (id: string) => Promise<unknown>;
      let message: string;
      let goalBefore: CaptureContext["goal"] = null;
      if (type === "ganho") {
        goalBefore = ctx?.goal && ctx.goal.month === form.date.slice(0, 7) && form.status === "PAID" ? ctx.goal : null;
        result = await addEntry({ kind: "INCOME", date: form.date, platform: form.platform.trim(), amount: parseAmount(form.amount, locale)!, currency: form.currency || ctx?.lastCurrency || "EUR", status: form.status, workId: form.workId || null });
        undo = deleteEntry;
        message = c.ganho.saved;
      } else if (type === "horas") {
        const work = form.targetWorkId ? ctx?.works.find((w) => w.id === form.targetWorkId) : undefined;
        const platform = work ? (work.platform ?? work.title) : form.target.trim();
        result = await logSession({ platform, date: form.date, hours: form.hours, workId: work?.id ?? null });
        undo = deleteSession;
        message = c.horas.saved.replace("{hours}", fmtHours(parseHours(form.hours)!, locale)).replace("{target}", work ? work.title : platform);
      } else if (type === "candidatura") {
        result = form.jobSlug
          ? await createApplication({ jobSlug: form.jobSlug, status: form.appStatus })
          : await createApplication({ title: form.job.trim(), company: form.company.trim() || undefined, status: form.appStatus, source: "MANUAL" });
        undo = deleteApplication;
        message = c.candidatura.saved;
      } else {
        result = await createReminders([{ title: form.what.trim(), startDate: form.remDate, time: form.remTime || null, unit: "NONE", interval: 1, leadDays: 0, email: true }]);
        undo = deleteReminder;
        message = c.lembrete.saved;
      }
      if (!result.ok) {
        setServerError(c.errors[errorKey(result.error)]);
        fb.error();
        return;
      }
      const id = result.id;
      const savedType = type;
      const after = goalBefore ? await captureGoal(goalBefore.month) : null;
      // M12: the save button draws its check, then the dialog closes (a second submit meanwhile is ignored).
      pendingDone.current = () => done(savedType, crossedGoal(goalBefore, after));
      fb.success(flushDone);
      await run({
        do: () => undefined,
        undo: async () => {
          if (!id) return;
          const r = (await undo(id)) as { ok?: boolean } | undefined;
          if (r && r.ok === false) throw new Error("undo_failed");
          router.refresh();
        },
        message,
      });
    } catch {
      setServerError(c.errors.generic);
      fb.error();
    } finally {
      setSaving(false);
    }
  }

  const typeOptions = CAPTURE_TYPES.map((t) => ({
    value: t,
    label: c.types[t],
    icon: lockReason(t, ctx) ? <Lock aria-hidden="true" className="v2-capture-lock" /> : undefined,
  }));
  const room = ctx?.applications.limit != null ? c.candidatura.room.replace("{used}", String(ctx.applications.active)).replace("{limit}", String(ctx.applications.limit)) : null;
  const billing = appPath(locale, "/billing");

  return (
    <Dialog open={open} onOpenChange={changeOpen}>
      <DialogContent className="v2-capture" aria-describedby={undefined}>
        <DialogHeader>
          <DialogTitle>
            {c.title}
            {wide ? <span className="v2-capture-kbd v2-caption">{c.shortcut}</span> : null}
          </DialogTitle>
        </DialogHeader>
        <Segmented<CaptureType> options={typeOptions} value={type} onChange={changeType} ariaLabel={c.typeLabel} block className="v2-capture-types" />
        <form
          noValidate
          className="v2-capture-form"
          onSubmit={(e) => {
            e.preventDefault();
            void save();
          }}
        >
          {serverError ? (
            <div className="v2-capture-error" role="alert">
              <CircleAlert aria-hidden="true" />
              <span>{serverError}</span>
              <Button type="submit" variant="link" size="sm">
                {c.errors.retry}
              </Button>
            </div>
          ) : null}
          <div key={type} className="v2-capture-body">
            {!ctx ? (
              // Until the plan is known: no locked panel flashing on the free plan, no form that cannot save yet.
              <div className="v2-capture-loading" aria-hidden="true">
                <Skeleton height={14} width="30%" />
                <Skeleton height={40} radius={10} />
                <Skeleton height={14} width="24%" />
                <Skeleton height={40} radius={10} />
              </div>
            ) : lock ? (
              <div className="v2-capture-locked">
                <Lock aria-hidden="true" />
                <div>
                  <p className="v2-label">{lock === "limit" ? c.locked.limitTitle : c.locked.proTitle}</p>
                  <p className="v2-meta">{lock === "limit" ? c.locked.limitBody : lock === "readOnly" ? c.locked.readOnlyBody : c.locked.proBody}</p>
                  <Button asChild variant="link">
                    <Link href={billing} onClick={() => changeOpen(false)}>
                      {c.locked.cta}
                    </Link>
                  </Button>
                </div>
              </div>
            ) : type === "ganho" ? (
              <>
                <Field label={c.ganho.platform} error={errors.platform} required id="cap-platform">
                  <Combobox value={form.platform} onValueChange={(v) => set("platform", v)} options={platformOptions} placeholder={c.ganho.platformPlaceholder} />
                </Field>
                <div className="v2-capture-row">
                  <Field label={c.ganho.amount} error={errors.amount} required id="cap-amount">
                    <Input inputMode="decimal" autoComplete="off" value={form.amount} onChange={(e) => set("amount", e.target.value)} className="num" />
                  </Field>
                  <Field label={c.ganho.currency}>
                    <Select options={(ctx?.currencies ?? [form.currency || "EUR"]).map((x) => ({ value: x, label: x }))} value={form.currency || ctx?.lastCurrency || ""} onValueChange={(v) => set("currency", v)} />
                  </Field>
                </div>
                <div className="v2-capture-row">
                  <Field label={c.ganho.date} error={errors.date} required id="cap-date">
                    <Input type="date" value={form.date} min={addDays(today, -3650)} max={maxDate(type, today, form.status)} onChange={(e) => set("date", e.target.value)} />
                  </Field>
                  <Field label={c.ganho.status}>
                    <Segmented<"PAID" | "PENDING">
                      size="sm"
                      block
                      ariaLabel={c.ganho.status}
                      value={form.status}
                      onChange={(v) => { set("status", v); clearError("date"); }}
                      options={[
                        { value: "PAID", label: c.ganho.paid },
                        { value: "PENDING", label: c.ganho.pending },
                      ]}
                    />
                  </Field>
                </div>
                {worksFor(form.platform).length ? (
                  <Field label={c.ganho.work}>
                    <Select
                      options={[{ value: "none", label: c.ganho.noWork }, ...worksFor(form.platform).map((w) => ({ value: w.id, label: w.title }))]}
                      value={form.workId || "none"}
                      onValueChange={(v) => set("workId", v === "none" ? "" : v)}
                    />
                  </Field>
                ) : null}
              </>
            ) : type === "horas" ? (
              <>
                <Field label={c.horas.target} error={errors.target} required id="cap-target">
                  <Combobox
                    value={form.target}
                    onValueChange={(v) => { setForm((f) => ({ ...f, target: v, targetWorkId: "" })); clearError("target"); }}
                    onSelect={(o) => setForm((f) => ({ ...f, targetWorkId: o.value.startsWith("w:") ? o.value.slice(2) : "" }))}
                    options={targetOptions}
                    placeholder={c.horas.targetPlaceholder}
                  />
                </Field>
                <div className="v2-capture-row">
                  <Field label={c.horas.hours} hint={c.horas.hoursHint} error={errors.hours} required id="cap-hours">
                    <Input inputMode="decimal" autoComplete="off" value={form.hours} onChange={(e) => set("hours", e.target.value)} className="num" />
                  </Field>
                  <Field label={c.horas.date} error={errors.date} required id="cap-date">
                    <Input type="date" value={form.date} min={addDays(today, -3650)} max={maxDate(type, today, form.status)} onChange={(e) => set("date", e.target.value)} />
                  </Field>
                </div>
              </>
            ) : type === "candidatura" ? (
              <>
                <Field label={c.candidatura.job} error={errors.job} required id="cap-job" hint={!form.jobSlug && form.job.trim().length >= 2 && !techLoading && comboboxMatches(jobOptions, form.job).length === 0 ? c.candidatura.notFound : undefined}>
                  <Combobox
                    value={form.job}
                    onValueChange={(v) => { setForm((f) => ({ ...f, job: v, jobSlug: "" })); clearError("job"); }}
                    onSelect={(o) => setForm((f) => ({ ...f, jobSlug: o.value, company: o.description ?? "" }))}
                    options={jobOptions}
                    loading={techLoading}
                    loadingText={c.candidatura.searching}
                    placeholder={c.candidatura.jobPlaceholder}
                  />
                </Field>
                {!form.jobSlug ? (
                  <Field label={c.candidatura.company}>
                    <Input autoComplete="off" value={form.company} onChange={(e) => set("company", e.target.value)} />
                  </Field>
                ) : null}
                <Field label={c.candidatura.status} hint={room ?? undefined}>
                  <Segmented<"SAVED" | "APPLIED">
                    size="sm"
                    block
                    ariaLabel={c.candidatura.status}
                    value={form.appStatus}
                    onChange={(v) => set("appStatus", v)}
                    options={[
                      { value: "SAVED", label: c.candidatura.saved_ },
                      { value: "APPLIED", label: c.candidatura.applied },
                    ]}
                  />
                </Field>
              </>
            ) : (
              <>
                <Field label={c.lembrete.what} error={errors.what} required id="cap-what">
                  <Input autoComplete="off" value={form.what} placeholder={c.lembrete.whatPlaceholder} onChange={(e) => set("what", e.target.value)} />
                </Field>
                <div className="v2-capture-row">
                  <Field label={c.lembrete.date} error={errors.date} required id="cap-date">
                    <Input type="date" value={form.remDate} min={today} onChange={(e) => set("remDate", e.target.value)} />
                  </Field>
                  <Field label={c.lembrete.time}>
                    <Input type="time" value={form.remTime} onChange={(e) => set("remTime", e.target.value)} />
                  </Field>
                </div>
                <div className="v2-capture-quick" role="group" aria-label={c.lembrete.quick}>
                  <Button type="button" variant="secondary" size="sm" onClick={() => setForm((f) => ({ ...f, remDate: addDays(today, 1), remTime: "09:00", remDateTouched: true }))}>
                    {c.lembrete.tomorrow}
                  </Button>
                  <Button type="button" variant="secondary" size="sm" onClick={() => setForm((f) => ({ ...f, remDate: nextMonday(today), remTime: f.remTime || "09:00", remDateTouched: true }))}>
                    {c.lembrete.monday}
                  </Button>
                  <Button type="button" variant="secondary" size="sm" onClick={() => setForm((f) => ({ ...f, remDate: addDays(today, 7), remDateTouched: true }))}>
                    {c.lembrete.week}
                  </Button>
                </div>
              </>
            )}
          </div>
          {!lock ? (
            <Button type="submit" size="lg" block loading={saving} disabled={!ctx} className="v2-capture-save" {...fb.bind}>
              {c.save}
            </Button>
          ) : null}
        </form>
      </DialogContent>
    </Dialog>
  );
}

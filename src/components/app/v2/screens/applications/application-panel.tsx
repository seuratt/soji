"use client";

import * as React from "react";
import { SHARED_TITLE_CLASS } from "@/components/app/v2/ui/shared-title";
import {
  BellPlus,
  Check,
  ChevronDown,
  CircleAlert,
  Download,
  ExternalLink,
  MessagesSquare,
} from "lucide-react";
import {
  Sheet,
  SheetBody,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from "@/components/app/v2/ui/sheet";
import { Button } from "@/components/app/v2/ui/button";
import { Menu, MenuTrigger } from "@/components/app/v2/ui/menu";
import { StatusDot } from "@/components/app/v2/ui/count-filters";
import { Field, Input, Textarea } from "@/components/app/v2/ui/field";
import { Segmented } from "@/components/app/v2/ui/segmented";
import { useUndoable } from "@/components/app/v2/hooks/use-undoable";
import { ActionRefused } from "@/components/app/v2/hooks/undoable";
import { restoreFocusSoon } from "@/components/app/v2/hooks/focus-return";
import { accountToday, EVENT_RANGE_DAYS, eventDateError } from "@/lib/app/date-guards";
import { addDays } from "@/lib/app/calendar";
import { eventParts, eventToUtc } from "@/lib/app/application-event";
import { Select } from "@/components/app/v2/ui/select";
import { Row, RowIcon } from "@/components/app/v2/ui/row";
import { Skeleton } from "@/components/app/v2/ui/skeleton";
import { toast } from "@/components/app/v2/ui/toast";
import { useDelayedFlag } from "@/components/app/v2/hooks/use-delayed-flag";
import {
  applicationPanelData,
  updateApplication,
  type ApplicationPanelData,
} from "@/app/actions/app-applications";
import { fmtDate, fmtTime } from "@/lib/app/format";
import { STATUS_DOT } from "@/lib/app/applications-view";
import { panelTimeline, TIMELINE_VISIBLE } from "@/lib/app/application-panel";
import type { ApplicationStatus } from "@/lib/app/profile-schema";
import type { APPLICATIONS_COPY } from "@/lib/app/copy-applications";
import { StatusMenuContent, type AppRowData } from "./application-row";
import { NOTE_MAX } from "./applications-dialogs";
import { useDockSpace, useDockedPanels, useSelectedRow } from "@/components/app/v2/hooks/use-v3";

type C = (typeof APPLICATIONS_COPY)["en"];

const fill = (s: string, v: Record<string, string | number>) =>
  s.replace(/\{(\w+)\}/g, (_, k) => String(v[k] ?? ""));
/** Notes are saved this long after the last key press (and at once on blur or when the panel closes). */
export const NOTES_DEBOUNCE = 800;

export type ApplicationPanelProps = {
  /** The row that was opened; null closes the panel. */
  row: AppRowData | null;
  c: C;
  locale: string;
  now: Date;
  timeZone?: string | null;
  links: { interview: string | null; cvBase: string };
  onClose: () => void;
  onMove: (row: AppRowData, to: ApplicationStatus) => void;
  onReminder: (row: AppRowData) => void;
  onOpenJob: (href: string) => void;
  /** The note was saved (the list's row follows without a reload). */
  onNotes: (id: string, text: string | null) => void;
  /** Unsaved notes per application (a save that failed when the panel closed), so reopening shows them. */
  drafts: Record<string, string>;
  onDraft: (id: string, text: string | null) => void;
  /** The save on close failed: the screen shows "As notas não foram guardadas" with "Abrir". */
  onLost: (id: string) => void;
};

/** The last non-null value, so the panel keeps its content during the exit animation. */
function useLast<T>(value: T | null): T | null {
  const [last, setLast] = React.useState(value);
  if (value !== null && value !== last) setLast(value);
  return value ?? last;
}

/**
 * Application panel v2 (APP-520): the same pattern as the job panel. `?app=id` in the URL (`useUrlLayer` shallow), opens
 * at once with the row's data (title, company, stage, note) and loads the rest in one call (history, linked CV, CV
 * versions, reminder dates).
 *
 * - Header: title (initial focus), company · applied on, the stage as a button-menu ("Mover para", same as the row).
 * - Linha do tempo (newest first; older steps behind "N passos anteriores"), Notas (saved as you type: "A guardar…" →
 *   "Guardado"; an error keeps the text and says so), CV enviado (download, change the version), Lembretes (next
 *   interview or test, the automatic "no reply" reminder, "Novo lembrete" → Registar), and "Treinar entrevista" when the
 *   stage is Entrevista.
 * - Closing (Esc, scrim, ×, back) returns focus to the row or card that opened it.
 */
export function ApplicationPanel(props: ApplicationPanelProps) {
  const { row: current, onClose } = props;
  const row = useLast(current);
  const open = current !== null;
  const id = row?.id ?? null;
  // App v3 (2026-12-13): beside the list on wide screens, not over it.
  const docked = useDockedPanels();
  useDockSpace(docked && open);
  useSelectedRow(docked && open && id ? `[data-app-id="${CSS.escape(id)}"], [data-bcard="${CSS.escape(id)}"]` : null);

  const onCloseAutoFocus = React.useCallback(
    (e: Event) => {
      const target = id
        ? document.querySelector<HTMLElement>(
            `[data-app-id="${CSS.escape(id)}"] .v2-row-hit, [data-bcard="${CSS.escape(id)}"] .v2-bcard-hit`,
          )
        : null;
      if (target) {
        e.preventDefault();
        target.focus({ preventScroll: false });
      }
    },
    [id],
  );

  return (
    <Sheet open={open} modal={!docked} onOpenChange={(o) => !o && onClose()}>
      <SheetContent dock={docked}
        aria-describedby={undefined}
        onCloseAutoFocus={onCloseAutoFocus}
      >
        {row && <PanelBody key={row.id} {...props} row={row} />}
      </SheetContent>
    </Sheet>
  );
}

type Load =
  | { state: "loading" }
  | { state: "error" }
  | { state: "ready"; data: ApplicationPanelData };
type Save = "idle" | "saving" | "saved" | "error";

function PanelBody({
  row,
  c,
  locale,
  now,
  timeZone,
  links,
  onMove,
  onReminder,
  onOpenJob,
  onNotes,
  drafts,
  onDraft,
  onLost,
}: ApplicationPanelProps & { row: AppRowData }) {
  const t = c.v2.panel;
  const [load, setLoad] = React.useState<Load>({ state: "loading" });
  const [attempt, setAttempt] = React.useState(0);
  const titleRef = React.useRef<HTMLHeadingElement>(null);
  React.useEffect(() => {
    let alive = true;
    applicationPanelData(row.id).then(
      (r) =>
        alive &&
        setLoad(r.ok ? { state: "ready", data: r } : { state: "error" }),
      () => alive && setLoad({ state: "error" }),
    );
    return () => {
      alive = false;
    };
  }, [row.id, attempt]);
  // After a status move or its undo (from the panel, the board or the list), the screen changes `row.status` only once
  // the server has confirmed it, so the history is read again then. Quietly: the current data stays on screen until the
  // new one arrives, and a failed refresh keeps it (fix after APP-520, timeline did not follow moves).
  const seenStatus = React.useRef(row.status);
  React.useEffect(() => {
    if (seenStatus.current === row.status) return;
    seenStatus.current = row.status;
    let alive = true;
    applicationPanelData(row.id).then(
      (r) => {
        if (alive && r.ok) setLoad((l) => (l.state === "loading" ? l : { state: "ready", data: r }));
      },
      () => undefined,
    );
    return () => {
      alive = false;
    };
  }, [row.id, row.status]);
  const slow = useDelayedFlag(load.state === "loading", 300);
  const retry = () => {
    setLoad({ state: "loading" });
    setAttempt((n) => n + 1);
    titleRef.current?.focus({ preventScroll: true });
  };

  const data = load.state === "ready" ? load.data : null;
  const d = (iso: string) => fmtDate(iso, "detail", locale, { timeZone, now });
  const appliedAt = data?.appliedAt ?? row.appliedAt;
  const status = c.status[row.status];

  return (
    <>
      <SheetHeader closeLabel={t.close}>
        <SheetTitle ref={titleRef} className={SHARED_TITLE_CLASS}>{row.title}</SheetTitle>
        <SheetDescription>
          {[
            row.company,
            appliedAt ? fill(t.appliedOn, { date: d(appliedAt) }) : null,
          ]
            .filter(Boolean)
            .join(" · ")}
        </SheetDescription>
        <div className="mt-2">
          <Menu>
            <MenuTrigger asChild>
              <Button
                variant="secondary"
                size="sm"
                className="v2-app-status min-w-[136px] justify-between"
                aria-label={`${status}, ${c.v2.changeStatus}`}
              >
                <span className="inline-flex items-center gap-1.5">
                  <StatusDot tone={STATUS_DOT[row.status]} />
                  {status}
                </span>
                <ChevronDown aria-hidden />
              </Button>
            </MenuTrigger>
            <StatusMenuContent
              status={row.status}
              c={c}
              onSelect={(to) => onMove(row, to)}
            />
          </Menu>
        </div>
      </SheetHeader>
      <SheetBody>
        {load.state === "error" ? (
          <section className="v2-apanel-sec" role="status">
            <p className="v2-body text-v2-fg-2">{t.loadError}</p>
            <div>
              <Button variant="secondary" onClick={retry}>
                {t.retry}
              </Button>
            </div>
          </section>
        ) : (
          <>
            <section
              className="v2-apanel-sec"
              aria-labelledby="ap-history"
              aria-busy={!data || undefined}
            >
              <h3 id="ap-history" className="v2-heading">
                {t.history}
              </h3>
              {data ? (
                <History events={data.events} c={c} d={d} />
              ) : slow ? (
                <Lines />
              ) : null}
            </section>

            <Notes key={row.id} row={row} c={c} locale={locale} draft={drafts[row.id]} onNotes={onNotes} onDraft={onDraft} onLost={onLost} />

            <section className="v2-apanel-sec" aria-labelledby="ap-cv">
              <h3 id="ap-cv" className="v2-heading">
                {t.cv}
              </h3>
              {data ? (
                <LinkedCv row={row} data={data} c={c} cvBase={links.cvBase} />
              ) : slow ? (
                <Lines n={1} />
              ) : null}
            </section>

            <section className="v2-apanel-sec" aria-labelledby="ap-rem">
              <h3 id="ap-rem" className="v2-heading">
                {t.reminders}
              </h3>
              {data ? (
                <Reminders
                  appId={row.id}
                  data={data}
                  c={c}
                  locale={locale}
                  now={now}
                  timeZone={timeZone}
                />
              ) : slow ? (
                <Lines n={1} />
              ) : null}
              <div>
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => onReminder(row)}
                >
                  <BellPlus aria-hidden />
                  {t.newReminder}
                </Button>
              </div>
            </section>

            {row.status === "INTERVIEW" && links.interview && (
              // A plain row (no frame inside the panel, APP-517 rule).
              <section className="v2-apanel-sec" aria-label={t.train}>
                <Row
                  className="v2-apanel-row"
                  href={`${links.interview}?app=${encodeURIComponent(row.id)}`}
                  leading={<RowIcon icon={<MessagesSquare />} tone="brand" />}
                  title={t.train}
                  meta={t.trainBody}
                  chevron
                />
              </section>
            )}
          </>
        )}
      </SheetBody>
      {row.href && (
        <SheetFooter>
          {row.external ? (
            <Button variant="secondary" size="lg" block asChild>
              <a href={row.href} target="_blank" rel="noopener noreferrer">
                <ExternalLink aria-hidden />
                {t.openJob}
              </a>
            </Button>
          ) : (
            <Button
              variant="secondary"
              size="lg"
              block
              onClick={() => onOpenJob(row.href!)}
            >
              <ExternalLink aria-hidden />
              {t.openJob}
            </Button>
          )}
        </SheetFooter>
      )}
    </>
  );
}

function Lines({ n = 3 }: { n?: number }) {
  return (
    <div className="flex flex-col gap-2" aria-hidden="true">
      {Array.from({ length: n }, (_, i) => (
        <Skeleton key={i} width={i === n - 1 ? "60%" : "90%"} height={14} />
      ))}
    </div>
  );
}

function History({
  events,
  c,
  d,
}: {
  events: ApplicationPanelData["events"];
  c: C;
  d: (iso: string) => string;
}) {
  const t = c.v2.panel;
  const [all, setAll] = React.useState(false);
  const { shown, hidden } = panelTimeline(
    events,
    all ? Infinity : TIMELINE_VISIBLE,
  );
  if (!shown.length) return null;
  return (
    <div className="flex flex-col gap-1">
      <ol className="v2-tl">
        {shown.map((e, i) => (
          <li
            key={e.id}
            className="v2-tl-item"
            data-current={i === 0 ? "" : undefined}
            aria-current={i === 0 ? "step" : undefined}
          >
            <span className={`v2-tl-dot v2-tl-dot--${STATUS_DOT[e.to]}`} aria-hidden="true" />
            <span className="v2-tl-title">{c.status[e.to]}</span>
            <time className="v2-tl-at num" dateTime={e.at}>
              {d(e.at)}
            </time>
          </li>
        ))}
      </ol>
      {hidden > 0 && (
        <div>
          <Button variant="link" size="sm" onClick={() => setAll(true)}>
            {fill(t.hidden, { n: hidden })}
          </Button>
        </div>
      )}
    </div>
  );
}

/** Shown once the note gets close to the limit (5 000). */
export const NOTES_COUNTER_FROM = 4500;

/**
 * Notes, saved as you type (debounce), at once on blur, when the connection comes back and when the panel closes
 * (APP-520 QA I1). A failed save keeps the text and the "dirty" state and says "Não guardado · Tentar outra vez".
 * If the save on close fails too, the screen keeps the text as a draft and offers to reopen the panel (`onLost`):
 * text is never lost silently.
 */
function Notes({
  row,
  c,
  locale,
  draft,
  onNotes,
  onDraft,
  onLost,
}: {
  row: AppRowData;
  c: C;
  locale: string;
  /** Unsaved text from an earlier opening (a save that failed on close). */
  draft?: string;
  onNotes: (id: string, text: string | null) => void;
  onDraft: (id: string, text: string | null) => void;
  onLost: (id: string) => void;
}) {
  const t = c.v2.panel;
  const [text, setText] = React.useState(draft ?? row.notes ?? "");
  const [save, setSave] = React.useState<Save>(draft != null ? "error" : "idle");
  const saved = React.useRef(row.notes ?? "");
  const pending = React.useRef<string | null>(draft ?? null);
  const timer = React.useRef<ReturnType<typeof setTimeout> | null>(null);
  const seq = React.useRef(0);
  const alive = React.useRef(true);
  const tooLong = text.length > NOTE_MAX;
  const num = React.useMemo(() => new Intl.NumberFormat(locale === "pt" ? "pt-PT" : locale === "es" ? "es-ES" : "en"), [locale]);

  /** Saves what is pending; true when nothing is left unsaved. */
  const flush = React.useCallback(async (): Promise<boolean> => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
    const value = pending.current;
    if (value === null || value === saved.current) {
      pending.current = null;
      return true;
    }
    if (value.length > NOTE_MAX) return false;
    const id = ++seq.current;
    if (alive.current) setSave("saving");
    try {
      const r = await updateApplication(row.id, { notes: value });
      if (!r.ok) throw new Error(r.error);
      saved.current = value;
      if (pending.current === value) pending.current = null;
      onNotes(row.id, value || null);
      onDraft(row.id, null);
      if (alive.current && id === seq.current) setSave("saved");
      return pending.current === null;
    } catch {
      // Keep the text and the dirty flag: tried again on the next change, on blur, when back online and on close.
      if (pending.current === null) pending.current = value;
      onDraft(row.id, pending.current);
      if (alive.current && id === seq.current) setSave("error");
      return false;
    }
  }, [row.id, onNotes, onDraft]);

  const flushRef = React.useRef(flush);
  React.useEffect(() => {
    flushRef.current = flush;
  }, [flush]);
  // Reopened with unsaved text from an earlier failure: try again at once.
  React.useEffect(() => {
    if (draft != null) void flushRef.current();
    // Only on opening.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  // Back online: save what is waiting.
  React.useEffect(() => {
    const online = () => void flushRef.current();
    window.addEventListener("online", online);
    return () => window.removeEventListener("online", online);
  }, []);
  const onLostRef = React.useRef(onLost);
  React.useEffect(() => {
    onLostRef.current = onLost;
  }, [onLost]);
  // Closing the panel (unmount) saves what is left; if that fails too, the screen offers to reopen it.
  React.useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
      if (pending.current === null || pending.current === saved.current) return;
      void flushRef.current().then((ok) => !ok && onLostRef.current(row.id));
    };
  }, [row.id]);

  const onChange = (v: string) => {
    setText(v);
    pending.current = v;
    if (timer.current) clearTimeout(timer.current);
    if (v.length <= NOTE_MAX) timer.current = setTimeout(() => void flush(), NOTES_DEBOUNCE);
  };

  return (
    <section className="v2-apanel-sec" aria-labelledby="ap-notes">
      <h3 id="ap-notes" className="v2-heading">
        {t.notes}
      </h3>
      {/* Labelled by the section heading (no second "Notas" label above the field). */}
      <Textarea
        rows={5}
        value={text}
        maxLength={NOTE_MAX}
        aria-labelledby="ap-notes"
        aria-describedby={tooLong ? "ap-notes-hint ap-notes-err" : "ap-notes-hint"}
        aria-invalid={tooLong || undefined}
        onChange={(e) => onChange(e.target.value)}
        onBlur={() => void flush()}
      />
      <div className="flex items-baseline justify-between gap-3">
        <p id="ap-notes-hint" className="v2-caption">
          {t.notesHint}
        </p>
        {text.length >= NOTES_COUNTER_FROM && (
          <p className="v2-caption num shrink-0" data-state={text.length >= NOTE_MAX ? "full" : undefined}>
            {fill(t.count, { n: num.format(text.length), max: num.format(NOTE_MAX) })}
          </p>
        )}
      </div>
      {tooLong && (
        <p id="ap-notes-err" role="alert" className="v2-field-error">
          <CircleAlert aria-hidden="true" />
          {c.v2.noteDialog.tooLong}
        </p>
      )}
      <div className="v2-autosave" role="status" data-state={save}>
        {save === "saving" ? (
          t.saving
        ) : save === "saved" ? (
          <>
            <Check aria-hidden="true" />
            {t.saved}
          </>
        ) : save === "error" ? (
          <>
            <CircleAlert aria-hidden="true" />
            <span>{t.saveError} ·</span>
            <Button variant="link" size="sm" className="v2-autosave-retry" onClick={() => void flush()}>
              {t.retrySave}
            </Button>
          </>
        ) : null}
      </div>
    </section>
  );
}

function LinkedCv({
  row,
  data,
  c,
  cvBase,
}: {
  row: AppRowData;
  data: ApplicationPanelData;
  c: C;
  cvBase: string;
}) {
  const t = c.v2.panel;
  const [cv, setCv] = React.useState(data.cv);
  const [busy, setBusy] = React.useState(false);
  const change = async (value: string) => {
    const next = value === "none" ? null : value;
    if ((cv?.id ?? null) === next) return;
    setBusy(true);
    const r = await updateApplication(row.id, { cvVersionId: next }).catch(
      () => null,
    );
    setBusy(false);
    if (!r?.ok) {
      toast.error(c.errors[r && !r.ok ? r.error : "invalid"]);
      return;
    }
    const v = data.cvs.find((x) => x.id === next);
    setCv(next ? { id: next, label: v?.label ?? null, deleted: !v } : null);
    toast.success(c.cv.saved);
  };
  const label = cv
    ? cv.deleted
      ? t.cvDeleted
      : (cv.label ?? t.cvDeleted)
    : t.cvNone;
  const options = [
    { value: "none", label: t.cvNone },
    ...(cv?.deleted
      ? [{ value: cv.id, label: t.cvDeleted, disabled: true }]
      : []),
    ...data.cvs.map((v) => ({ value: v.id, label: v.label })),
  ];
  return (
    <div className="flex flex-col gap-3">
      {/* Without a CV, the picker alone says "Sem CV ligado" (no second line repeating it). */}
      {(cv || data.cvs.length === 0) && (
        <div className="flex min-w-0 items-center justify-between gap-3">
          <p
            className={
              cv && !cv.deleted
                ? "v2-label min-w-0 truncate"
                : "v2-body min-w-0 truncate text-v2-fg-3"
            }
          >
            {label}
          </p>
          {cv && !cv.deleted && (
            <Button variant="secondary" size="sm" asChild>
              <a
                href={`${cvBase}/${encodeURIComponent(cv.id)}/export?format=pdf`}
                download
              >
                <Download aria-hidden />
                {t.download}
              </a>
            </Button>
          )}
        </div>
      )}
      {data.cvs.length > 0 && (
        <Field label={t.cvLink} disabled={busy}>
          <Select
            options={options}
            value={cv?.id ?? "none"}
            onValueChange={(v) => void change(v)}
            disabled={busy}
          />
        </Field>
      )}
    </div>
  );
}

function Reminders({ appId, data, c, locale, now, timeZone }: { appId: string; data: ApplicationPanelData; c: C; locale: string; now: Date; timeZone?: string | null }) {
  const t = c.v2.panel;
  const e = t.event;
  const run = useUndoable();
  const [event, setEvent] = React.useState<{ at: string | null; kind: "INTERVIEW" | "TEST" }>({ at: data.eventAt, kind: data.eventKind ?? "INTERVIEW" });
  const [editing, setEditing] = React.useState(false);
  const [form, setForm] = React.useState({ kind: event.kind, date: "", time: "" });
  const [error, setError] = React.useState<string | null>(null);
  const [pending, setPending] = React.useState(false);
  const editBtn = React.useRef<HTMLButtonElement>(null);
  const dateRef = React.useRef<HTMLInputElement>(null);
  // Opening the form moves focus to the date (the "Alterar" button it replaced is gone).
  React.useEffect(() => {
    if (editing) dateRef.current?.focus({ preventScroll: true });
  }, [editing]);
  const tz = timeZone || "Europe/Lisbon";
  const kindLabel = (k: "INTERVIEW" | "TEST") => (k === "TEST" ? e.test : e.interview);
  const when = (iso: string) => `${fmtDate(iso, "detail", locale, { timeZone, now })}, ${fmtTime(iso, locale, { timeZone })}`;

  const startEdit = () => {
    const parts = event.at ? eventParts(event.at, tz) : { date: accountToday(tz, now), time: "10:00" };
    setForm({ kind: event.kind, ...parts });
    setError(null);
    setEditing(true);
  };
  const stopEdit = () => {
    setEditing(false);
    restoreFocusSoon(() => editBtn.current);
  };
  // Saves (or removes, `next` null) the date with the existing updateApplication; Desfazer puts the previous one back.
  const apply = async (next: { at: string | null; kind: "INTERVIEW" | "TEST" }, message: string) => {
    const prev = event;
    setPending(true);
    await run({
      do: async () => {
        const r = await updateApplication(appId, { eventAt: next.at, eventKind: next.kind });
        if (!r.ok) throw new ActionRefused(c.errors[r.error]);
        setEvent(next);
        setEditing(false);
      },
      undo: async () => {
        const r = await updateApplication(appId, { eventAt: prev.at, eventKind: prev.kind });
        if (!r.ok) throw new ActionRefused(c.errors[r.error]);
        setEvent(prev);
      },
      message,
      errorMessage: c.v2.undo.network,
      undoErrorMessage: c.v2.undo.network,
      focusAfter: () => editBtn.current,
    });
    setPending(false);
  };
  const save = (ev: React.FormEvent) => {
    ev.preventDefault();
    const bad = eventDateError(form.date, accountToday(tz, now));
    const at = bad ? null : eventToUtc(form.date, form.time, tz);
    if (bad || !at) {
      setError(c.errors[bad ?? "invalid"]);
      return;
    }
    const iso = at.toISOString();
    void apply({ at: iso, kind: form.kind }, fill(e.saved, { kind: kindLabel(form.kind), when: when(iso) }));
  };

  const upcoming = event.at && Date.parse(event.at) >= now.getTime() - 86_400_000;
  return (
    <div className="flex flex-col gap-3">
      {editing ? (
        <form className="flex flex-col gap-3" onSubmit={save} aria-label={event.at ? e.change : e.add}>
          <Segmented
            ariaLabel={e.kind}
            size="sm"
            value={form.kind}
            onChange={(v) => setForm((f) => ({ ...f, kind: v as "INTERVIEW" | "TEST" }))}
            options={[
              { value: "INTERVIEW", label: e.interview },
              { value: "TEST", label: e.test },
            ]}
          />
          <div className="grid grid-cols-2 gap-3">
            <Field label={e.date} required error={error ?? undefined}>
              <Input ref={dateRef} type="date" min={addDays(accountToday(tz, now), -EVENT_RANGE_DAYS)} max={addDays(accountToday(tz, now), EVENT_RANGE_DAYS)} value={form.date} onChange={(x) => setForm((f) => ({ ...f, date: x.target.value }))} />
            </Field>
            <Field label={e.time} required>
              <Input type="time" value={form.time} onChange={(x) => setForm((f) => ({ ...f, time: x.target.value }))} />
            </Field>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button type="submit" size="sm" loading={pending}>
              {e.save}
            </Button>
            <Button type="button" variant="ghost" size="sm" onClick={stopEdit}>
              {e.cancel}
            </Button>
            {event.at && (
              <Button type="button" variant="ghost" size="sm" className="ml-auto" onClick={() => void apply({ at: null, kind: event.kind }, e.removed)}>
                {e.remove}
              </Button>
            )}
          </div>
        </form>
      ) : (
        <ul className="flex flex-col gap-1.5">
          {event.at && (
            <li className="flex min-w-0 items-center justify-between gap-3">
              <span className={upcoming ? "v2-body text-v2-fg-2" : "v2-body text-v2-fg-3"}>{fill(t.nextEvent, { kind: kindLabel(event.kind), when: when(event.at) })}</span>
              <Button ref={editBtn} variant="link" size="sm" onClick={startEdit} aria-label={`${e.change}: ${kindLabel(event.kind)}`}>
                {e.change}
              </Button>
            </li>
          )}
          {data.remindAt && <li className="v2-body text-v2-fg-2">{fill(t.autoReminder, { date: fmtDate(data.remindAt, "detail", locale, { timeZone, now }) })}</li>}
          {!event.at && !data.remindAt && <li className="v2-body text-v2-fg-3">{t.noReminders}</li>}
          {!event.at && (
            <li>
              <Button ref={editBtn} variant="link" size="sm" onClick={startEdit}>
                {e.add}
              </Button>
            </li>
          )}
        </ul>
      )}
    </div>
  );
}

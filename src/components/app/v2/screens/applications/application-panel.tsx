"use client";

import * as React from "react";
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
import { Field, Textarea } from "@/components/app/v2/ui/field";
import { Select } from "@/components/app/v2/ui/select";
import { List } from "@/components/app/v2/ui/list";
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
    <Sheet open={open} onOpenChange={(o) => !o && onClose()}>
      <SheetContent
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
        <SheetTitle ref={titleRef}>{row.title}</SheetTitle>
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

            <Notes key={row.id} row={row} c={c} onNotes={onNotes} />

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
              <section className="v2-apanel-sec" aria-label={t.train}>
                <List>
                  <Row
                    href={`${links.interview}?app=${encodeURIComponent(row.id)}`}
                    leading={<RowIcon icon={<MessagesSquare />} tone="brand" />}
                    title={t.train}
                    meta={t.trainBody}
                    chevron
                  />
                </List>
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
            <span className="v2-tl-dot" aria-hidden="true" />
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

/** Notes, saved as you type (debounce), at once on blur and when the panel closes. */
function Notes({
  row,
  c,
  onNotes,
}: {
  row: AppRowData;
  c: C;
  onNotes: (id: string, text: string | null) => void;
}) {
  const t = c.v2.panel;
  const [text, setText] = React.useState(row.notes ?? "");
  const [save, setSave] = React.useState<Save>("idle");
  const saved = React.useRef(row.notes ?? "");
  const pending = React.useRef<string | null>(null);
  const timer = React.useRef<ReturnType<typeof setTimeout> | null>(null);
  const seq = React.useRef(0);
  const tooLong = text.length > NOTE_MAX;

  const flush = React.useCallback(async () => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
    const value = pending.current;
    if (value === null || value === saved.current || value.length > NOTE_MAX)
      return;
    pending.current = null;
    const id = ++seq.current;
    setSave("saving");
    try {
      const r = await updateApplication(row.id, { notes: value });
      if (!r.ok) throw new Error(r.error);
      saved.current = value;
      onNotes(row.id, value || null);
      if (id === seq.current) setSave("saved");
    } catch {
      // Keep the text; it is tried again on the next change or on blur.
      pending.current = value;
      if (id === seq.current) setSave("error");
    }
  }, [row.id, onNotes]);

  // Closing the panel (unmount) saves what was typed in the last moments.
  const flushRef = React.useRef(flush);
  React.useEffect(() => {
    flushRef.current = flush;
  }, [flush]);
  React.useEffect(() => () => void flushRef.current(), []);

  const onChange = (v: string) => {
    setText(v);
    pending.current = v;
    if (timer.current) clearTimeout(timer.current);
    if (v.length <= NOTE_MAX)
      timer.current = setTimeout(() => void flush(), NOTES_DEBOUNCE);
  };

  const status =
    save === "saving" ? (
      t.saving
    ) : save === "saved" ? (
      <>
        <Check aria-hidden="true" />
        {t.saved}
      </>
    ) : save === "error" ? (
      <>
        <CircleAlert aria-hidden="true" />
        {t.saveError}
      </>
    ) : null;

  return (
    <section className="v2-apanel-sec" aria-labelledby="ap-notes">
      <h3 id="ap-notes" className="v2-heading">
        {t.notes}
      </h3>
      {/* Labelled by the section heading (no second "Notas" label above the field). */}
      <Textarea
        rows={5}
        value={text}
        aria-labelledby="ap-notes"
        aria-describedby={
          tooLong ? "ap-notes-hint ap-notes-err" : "ap-notes-hint"
        }
        aria-invalid={tooLong || undefined}
        onChange={(e) => onChange(e.target.value)}
        onBlur={() => void flush()}
      />
      <p id="ap-notes-hint" className="v2-caption">
        {t.notesHint}
      </p>
      {tooLong && (
        <p id="ap-notes-err" role="alert" className="v2-field-error">
          <CircleAlert aria-hidden="true" />
          {c.v2.noteDialog.tooLong}
        </p>
      )}
      <p className="v2-autosave" role="status" data-state={save}>
        {status}
      </p>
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

function Reminders({
  data,
  c,
  locale,
  now,
  timeZone,
}: {
  data: ApplicationPanelData;
  c: C;
  locale: string;
  now: Date;
  timeZone?: string | null;
}) {
  const t = c.v2.panel;
  const items: string[] = [];
  if (data.eventAt && Date.parse(data.eventAt) >= now.getTime() - 86_400_000) {
    const kind = data.eventKind === "TEST" ? c.sheet.test : c.sheet.interview;
    items.push(
      fill(t.nextEvent, {
        kind,
        when: `${fmtDate(data.eventAt, "detail", locale, { timeZone, now })}, ${fmtTime(data.eventAt, locale, { timeZone })}`,
      }),
    );
  }
  if (data.remindAt)
    items.push(
      fill(t.autoReminder, {
        date: fmtDate(data.remindAt, "detail", locale, { timeZone, now }),
      }),
    );
  if (!items.length)
    return <p className="v2-body text-v2-fg-3">{t.noReminders}</p>;
  return (
    <ul className="flex flex-col gap-1.5">
      {items.map((s) => (
        <li key={s} className="v2-body text-v2-fg-2">
          {s}
        </li>
      ))}
    </ul>
  );
}

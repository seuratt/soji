"use client";

import * as React from "react";
import { BriefcaseBusiness, ChevronDown, Clock, Ellipsis, Pause, Pencil, Play, Plus, Square, Trash2, Wallet } from "lucide-react";
import { Sheet, SheetBody, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle } from "@/components/app/v2/ui/sheet";
import { Section } from "@/components/app/v2/ui/section";
import { List } from "@/components/app/v2/ui/list";
import { Row, RowIcon } from "@/components/app/v2/ui/row";
import { Chip } from "@/components/app/v2/ui/chip";
import { Button } from "@/components/app/v2/ui/button";
import { Menu, MenuContent, MenuItem, MenuLabel, MenuRadioGroup, MenuRadioItem, MenuSeparator, MenuTrigger } from "@/components/app/v2/ui/menu";
import { RowSkeleton } from "@/components/app/v2/ui/skeleton";
import { useDelayedFlag } from "@/components/app/v2/hooks/use-delayed-flag";
import { useUndoable } from "@/components/app/v2/hooks/use-undoable";
import { ActionRefused } from "@/components/app/v2/hooks/undoable";
import { useCapture } from "@/components/app/v2/capture/capture-provider";
import { toast } from "@/components/app/v2/ui/toast";
import { platformPanelData, removePlatform, removeSession, removeWork, restorePlatform, restoreSession, restoreWork, setPlatformStage } from "@/app/actions/app-platforms-v2";
import { setWorkStatus } from "@/app/actions/app-work";
import { fmtDate, fmtHours, fmtMoney } from "@/lib/app/format";
import { PLATFORM_STAGES, type PanelRow, type PlatformStage } from "@/lib/app/platforms";
import { NO_PLATFORM_KEY, fromApplicationMeta, stageTone, type PanelWork, type PlatformPanelData } from "@/lib/app/platforms-v2";
import type { MoneyPlatformsCopy } from "@/lib/app/copy-money-platforms";
import type { PlatformsCopy } from "@/lib/app/copy-platforms";
import type { WORK_COPY } from "@/lib/app/copy-work";
import { DetailsDialog, WorkDialog } from "./platform-dialogs";

type WorkCopy = (typeof WORK_COPY)["pt"];
const fill = (s: string, v: Record<string, string | number>) => s.replace(/\{(\w+)\}/g, (m, k: string) => (k in v ? String(v[k]) : m));

/** The last non-null value, so the panel keeps its content while it slides out (the URL already dropped `?platform=`). */
function useLast<T>(value: T | null): T | null {
  const [last, setLast] = React.useState(value);
  if (value !== null && value !== last) setLast(value);
  return value ?? last;
}

export type PlatformPanelProps = {
  /** The list row that opened the panel (opens at once with it), or the "work without a platform" entry. */
  row: PanelRow | { key: typeof NO_PLATFORM_KEY; name: string } | null;
  c: MoneyPlatformsCopy;
  pc: PlatformsCopy;
  wc: WorkCopy;
  locale: string;
  today: string;
  canEdit: boolean;
  currencies: string[];
  payoutsHref: string;
  onClose: () => void;
  /** Something changed on the server (refresh the list behind). */
  onChanged: () => void;
};

/**
 * Platform panel (APP-528, same pattern as the job and application panels): `?platform=key` in the URL (useUrlLayer
 * shallow), opens at once with the row's data and loads the rest in one call (platformPanelData).
 * - Header: name (initial focus), stage as a button-menu (manual stages or back to automatic).
 * - Trabalhos: the works for this platform (ex-`/app/work`): new, edit, pause/resume/end, delete with Desfazer.
 * - Horas recentes: last 30 sessions with ⋯ → Apagar (Desfazer).
 * - Detalhes: rate, cadence, payday, notes (edit; remove with Desfazer). Formas de receber: link to the tool.
 * - Footer: "Registar horas" (Registar with the platform preset).
 * Closing returns focus to the row that opened it.
 */
export function PlatformPanel(props: PlatformPanelProps) {
  const { row: current, onClose } = props;
  const row = useLast(current);
  const open = current !== null;
  const key = row?.key ?? null;
  const onCloseAutoFocus = React.useCallback(
    (e: Event) => {
      const target = key ? document.querySelector<HTMLElement>(`[data-plat-key="${CSS.escape(key)}"] .v2-row-hit`) : null;
      if (target) {
        e.preventDefault();
        target.focus({ preventScroll: false });
      }
    },
    [key],
  );
  return (
    <Sheet open={open} onOpenChange={(o) => !o && onClose()}>
      <SheetContent aria-describedby={undefined} onCloseAutoFocus={onCloseAutoFocus}>
        {row && <PanelBody key={row.key} {...props} row={row} />}
      </SheetContent>
    </Sheet>
  );
}

type Load = { state: "loading" } | { state: "error" } | { state: "ready"; data: PlatformPanelData };

function PanelBody({ row, c, pc, wc, locale, today, canEdit, currencies, payoutsHref, onChanged }: PlatformPanelProps & { row: NonNullable<PlatformPanelProps["row"]> }) {
  const t = c.panel;
  const none = row.key === NO_PLATFORM_KEY;
  const panelRow = none ? null : (row as PanelRow);
  const [load, setLoad] = React.useState<Load>({ state: "loading" });
  const [attempt, setAttempt] = React.useState(0);
  const [hidden, setHidden] = React.useState<Record<string, true>>({});
  const [dialog, setDialog] = React.useState<{ kind: "details" } | { kind: "work"; work: PanelWork | null } | null>(null);
  const [stage, setStage] = React.useState<{ stage: PlatformStage | null; manual: boolean } | null>(null);
  const titleRef = React.useRef<HTMLHeadingElement>(null);
  const run = useUndoable();
  const { openCapture } = useCapture();

  const reload = React.useCallback(() => setAttempt((n) => n + 1), []);
  // Hours logged elsewhere (Registar from the footer or the row) refresh the list behind; read the panel again then.
  const rowMinutes = panelRow?.minutes ?? 0;
  React.useEffect(() => {
    let alive = true;
    platformPanelData(row.key === NO_PLATFORM_KEY ? NO_PLATFORM_KEY : row.name).then(
      (r) => {
        if (!alive) return;
        setLoad((l) => (r.ok ? { state: "ready", data: r } : l.state === "ready" ? l : { state: "error" }));
        setHidden({});
      },
      () => alive && setLoad((l) => (l.state === "ready" ? l : { state: "error" })),
    );
    return () => {
      alive = false;
    };
  }, [row.key, row.name, attempt, rowMinutes]);
  const slow = useDelayedFlag(load.state === "loading", 300);
  const data = load.state === "ready" ? load.data : null;

  const errorText = (code: string) => (code === "signed_out" ? c.toast.signedOut : code === "forbidden" ? c.toast.forbidden : c.toast.error);
  const changed = () => {
    reload();
    onChanged();
  };
  const curStage = stage?.stage ?? panelRow?.stage ?? null;
  const manual = stage?.manual ?? panelRow?.stageManual ?? false;
  const stageLabel = curStage ? pc.stages[curStage] : pc.noStage;

  const onStage = async (v: string) => {
    if (!panelRow) return;
    const next = v === "auto" ? null : (v as PlatformStage);
    const prev = { stage: curStage, manual };
    setStage({ stage: next ?? panelRow.stage, manual: next !== null });
    try {
      const r = await setPlatformStage(panelRow.name, next);
      if (!r.ok) throw new Error(r.error);
      toast.success(next ? fill(c.toast.stage, { s: pc.stages[next] }) : c.toast.stageAuto);
      changed();
    } catch {
      setStage(prev);
      toast.error(c.toast.error);
    }
  };

  // Delete with Desfazer (signed snapshot; the restore brings the same row back). Focus: the next row, else the section.
  const neighbour = (attr: string, id: string, fallback: () => HTMLElement | null) => {
    const all = Array.from(document.querySelectorAll<HTMLElement>(`[${attr}]`));
    const i = all.findIndex((el) => el.getAttribute(attr) === id);
    const pick = (el?: HTMLElement) => el?.querySelector<HTMLElement>(".v2-row-hit, button") ?? null;
    const target = i >= 0 ? (pick(all[i + 1]) ?? pick(all[i - 1])) : null;
    return () => target ?? fallback();
  };
  // Fallback when the list is now empty: the section's own control ("Novo trabalho", "Editar detalhes"), else the panel title.
  const sectionFocus = (id: string) => () =>
    document.getElementById(id)?.querySelector<HTMLElement>("button:not([disabled]), a[href]") ?? titleRef.current;
  const removeWith = (opts: { id: string; attr: string; section: string; message: string; remove: () => Promise<{ ok: boolean; undo?: string; error?: string }>; restore: (token: string) => Promise<{ ok: boolean; error?: string }> }) => {
    let token: string | undefined;
    const focusAfter = neighbour(opts.attr, opts.id, sectionFocus(opts.section));
    void run({
      do: async () => {
        const r = await opts.remove();
        if (!r.ok) throw new ActionRefused(errorText(r.error ?? ""));
        token = r.undo;
        setHidden((m) => ({ ...m, [opts.id]: true }));
        onChanged();
      },
      undo: async () => {
        if (!token) return;
        const r = await opts.restore(token);
        if (!r.ok) throw new ActionRefused(r.error === "signed_out" || r.error === "forbidden" ? errorText(r.error) : c.toast.undoChanged);
        setHidden((m) => {
          const n = { ...m };
          delete n[opts.id];
          return n;
        });
        changed();
      },
      message: opts.message,
      errorMessage: c.toast.undoNetwork,
      undoErrorMessage: c.toast.undoNetwork,
      focusAfter,
      focusAfterUndo: () => document.querySelector<HTMLElement>(`[${opts.attr}="${CSS.escape(opts.id)}"] .v2-row-hit, [${opts.attr}="${CSS.escape(opts.id)}"] button`),
    });
  };

  const onWorkStatus = async (w: PanelWork, status: "ACTIVE" | "PAUSED" | "ENDED") => {
    try {
      const r = await setWorkStatus(w.id, status);
      if (!r.ok) throw new ActionRefused(errorText(r.error));
      toast.success(c.toast.workStatus[status]);
      changed();
    } catch (e) {
      toast.error(e instanceof ActionRefused ? e.message : c.toast.undoNetwork);
    }
  };

  const works = data?.works.filter((w) => !hidden[w.id]) ?? [];
  const sessions = data?.sessions.filter((s) => !hidden[s.id]) ?? [];
  const details = data?.platform ?? null;
  const d = (ymd: string) => fmtDate(ymd, "list", locale, { timeZone: "UTC" });
  const payLabel = (w: PanelWork) => {
    if (w.rateCents == null) return wc.pay.none;
    const r = fmtMoney(w.rateCents, w.currency, locale);
    if (w.payType === "HOURLY") return fill(wc.pay.perHour, { rate: r });
    if (w.payType === "TASK") return fill(wc.pay.perTask, { rate: r });
    return fill(w.fixedPeriod === "PROJECT" ? wc.pay.perProject : wc.pay.perMonth, { rate: r });
  };

  return (
    <>
      <SheetHeader closeLabel={t.close}>
        <SheetTitle ref={titleRef}>{none ? t.noPlatformTitle : row.name}</SheetTitle>
        <SheetDescription>
          {none
            ? t.noPlatformBody
            : [panelRow!.minutes > 0 ? fill(c.hoursMeta, { h: fmtHours(panelRow!.minutes, locale) }) : null, panelRow!.perHourCents != null && data ? `${fmtMoney(panelRow!.perHourCents, data.base, locale)} ${c.perHour}` : null].filter(Boolean).join(" · ")}
        </SheetDescription>
        {!none &&
          (canEdit ? (
            <Menu>
              <MenuTrigger asChild>
                <Button variant="secondary" size="sm" aria-label={fill(t.stageMenu, { s: stageLabel })} className="v2-plat-stage">
                  <Chip tone={stageTone(curStage)} size="sm">
                    {stageLabel}
                  </Chip>
                  {!manual && curStage && <span className="v2-meta">{t.stageAutoNow}</span>}
                  <ChevronDown aria-hidden />
                </Button>
              </MenuTrigger>
              <MenuContent align="start">
                <MenuLabel>{pc.form.stage}</MenuLabel>
                <MenuRadioGroup value={manual && curStage ? curStage : "auto"} onValueChange={onStage}>
                  <MenuRadioItem value="auto">{t.stageAuto}</MenuRadioItem>
                  {PLATFORM_STAGES.map((s) => (
                    <MenuRadioItem key={s} value={s}>
                      {pc.stages[s]}
                    </MenuRadioItem>
                  ))}
                </MenuRadioGroup>
              </MenuContent>
            </Menu>
          ) : (
            <Chip tone={stageTone(curStage)} size="sm">
              {stageLabel}
            </Chip>
          ))}
      </SheetHeader>
      <SheetBody>
        {load.state === "error" ? (
          <div className="v2-plat-error" role="alert">
            <p className="v2-body">{t.loadError}</p>
            <Button
              variant="secondary"
              onClick={() => {
                setLoad({ state: "loading" });
                reload();
                titleRef.current?.focus({ preventScroll: true });
              }}
            >
              {t.retry}
            </Button>
          </div>
        ) : !data ? (
          slow ? (
            <RowSkeleton count={4} leading />
          ) : null
        ) : (
          <>
            <Section
              id="plat-works"
              title={t.works}
              headingLevel={3}
              action={
                canEdit ? (
                  <Button variant="link" onClick={() => setDialog({ kind: "work", work: null })}>
                    <Plus aria-hidden />
                    {t.addWork}
                  </Button>
                ) : undefined
              }
            >
              {works.length === 0 ? (
                <p className="v2-meta text-v2-fg-2">{t.noWorks}</p>
              ) : (
                <List>
                  {works.map((w) => {
                    // Bug 27/11: status as a chip and the source application, so a project moved to "A trabalhar" stands out.
                    const meta: React.ReactNode[] = [
                      <Chip key="st" tone={w.status === "ACTIVE" ? "ok" : w.status === "PAUSED" ? "warn" : "neutral"} size="sm">
                        {wc.status[w.status]}
                      </Chip>,
                      payLabel(w),
                    ];
                    const from = fromApplicationMeta(w.title, w.fromApplication, t);
                    if (from) meta.push(from);
                    if (w.monthCents) meta.push(fill(t.workMonth, { a: fmtMoney(w.monthCents, data.base, locale) }));
                    if (w.missingFx > 0)
                      meta.push(
                        <span key="fx" className="text-v2-warn" title={t.noFxHint}>
                          {fill(t.noFx, { n: w.missingFx })}
                        </span>,
                      );
                    if (w.status === "ENDED" && w.endDate) meta.push(fill(t.workEnded, { d: d(w.endDate) }));
                    else if (w.startDate) meta.push(fill(t.workSince, { d: d(w.startDate) }));
                    return (
                      <Row
                        key={w.id}
                        data-work-id={w.id}
                        leading={<RowIcon icon={<BriefcaseBusiness />} tone={w.status === "ACTIVE" ? "ok" : "neutral"} />}
                        title={w.title}
                        meta={meta}
                        onClick={canEdit ? () => setDialog({ kind: "work", work: w }) : undefined}
                        hoverActions={
                          canEdit ? (
                            <Menu>
                              <MenuTrigger asChild>
                                <Button variant="icon" size="sm" aria-label={fill(t.workActions, { t: w.title })}>
                                  <Ellipsis aria-hidden />
                                </Button>
                              </MenuTrigger>
                              <MenuContent align="end">
                                <MenuItem icon={<Pencil />} onSelect={() => setDialog({ kind: "work", work: w })}>
                                  {t.edit}
                                </MenuItem>
                                {w.status === "ACTIVE" && (
                                  <MenuItem icon={<Pause />} onSelect={() => onWorkStatus(w, "PAUSED")}>
                                    {t.pause}
                                  </MenuItem>
                                )}
                                {w.status !== "ACTIVE" && (
                                  <MenuItem icon={<Play />} onSelect={() => onWorkStatus(w, "ACTIVE")}>
                                    {t.resume}
                                  </MenuItem>
                                )}
                                {w.status !== "ENDED" && (
                                  <MenuItem icon={<Square />} onSelect={() => onWorkStatus(w, "ENDED")}>
                                    {t.end}
                                  </MenuItem>
                                )}
                                <MenuSeparator />
                                <MenuItem
                                  icon={<Trash2 />}
                                  danger
                                  onSelect={() =>
                                    removeWith({ id: w.id, attr: "data-work-id", section: "plat-works", message: c.toast.workRemoved, remove: () => removeWork(w.id), restore: restoreWork })
                                  }
                                >
                                  {t.remove}
                                </MenuItem>
                              </MenuContent>
                            </Menu>
                          ) : undefined
                        }
                      />
                    );
                  })}
                </List>
              )}
            </Section>

            {!none && (
              <Section id="plat-hours" title={t.hours} headingLevel={3}>
                {sessions.length === 0 ? (
                  <p className="v2-meta text-v2-fg-2">{t.noHours}</p>
                ) : (
                  <List>
                    {sessions.map((s) => (
                      <Row
                        key={s.id}
                        data-session-id={s.id}
                        leading={<RowIcon icon={<Clock />} />}
                        title={d(s.date)}
                        meta={s.note ? [s.note] : undefined}
                        trailing={<span className="v2-label v2-plat-num">{fmtHours(s.minutes, locale)}</span>}
                        hoverActions={
                          canEdit ? (
                            <Menu>
                              <MenuTrigger asChild>
                                <Button variant="icon" size="sm" aria-label={fill(t.sessionActions, { d: d(s.date) })}>
                                  <Ellipsis aria-hidden />
                                </Button>
                              </MenuTrigger>
                              <MenuContent align="end">
                                <MenuItem
                                  icon={<Trash2 />}
                                  danger
                                  onSelect={() =>
                                    removeWith({ id: s.id, attr: "data-session-id", section: "plat-hours", message: c.toast.sessionRemoved, remove: () => removeSession(s.id), restore: restoreSession })
                                  }
                                >
                                  {t.remove}
                                </MenuItem>
                              </MenuContent>
                            </Menu>
                          ) : undefined
                        }
                      />
                    ))}
                  </List>
                )}
              </Section>
            )}

            {!none && (
              <Section
                id="plat-details"
                title={t.details}
                headingLevel={3}
                action={
                  canEdit ? (
                    <Button variant="link" onClick={() => setDialog({ kind: "details" })}>
                      {details ? t.editDetails : t.addDetails}
                    </Button>
                  ) : undefined
                }
              >
                <dl className="v2-plat-dl">
                  <div>
                    <dt className="v2-meta">{t.rate}</dt>
                    <dd className="v2-label">{details?.rateCents != null ? `${fmtMoney(details.rateCents, details.currency, locale)}/h` : t.none}</dd>
                  </div>
                  <div>
                    <dt className="v2-meta">{t.cadence}</dt>
                    <dd className="v2-label">{details?.payCadence ? (pc.cadences as Record<string, string>)[details.payCadence] : t.none}</dd>
                  </div>
                  <div>
                    <dt className="v2-meta">{t.payDay}</dt>
                    <dd className="v2-label">{details?.payDay || t.none}</dd>
                  </div>
                  {details?.notes && (
                    <div className="v2-plat-dl-wide">
                      <dt className="v2-meta">{t.notes}</dt>
                      <dd className="v2-body">{details.notes}</dd>
                    </div>
                  )}
                </dl>
                {canEdit && details && (
                  <Button
                    variant="link"
                    className="v2-plat-remove"
                    onClick={() =>
                      removeWith({ id: details.id, attr: "data-details-id", section: "plat-details", message: c.toast.detailsRemoved, remove: () => removePlatform(details.id), restore: restorePlatform })
                    }
                  >
                    {t.removeDetails}
                  </Button>
                )}
              </Section>
            )}

            {!none && (
              <List className="v2-plat-payouts">
                <Row href={payoutsHref} leading={<RowIcon icon={<Wallet />} />} title={t.payouts} meta={t.payoutsMeta} chevron />
              </List>
            )}
          </>
        )}
      </SheetBody>
      {canEdit && !none && (
        <SheetFooter>
          <Button size="lg" block onClick={() => openCapture("horas", { platform: row.name })}>
            <Clock aria-hidden />
            {c.logHours}
          </Button>
        </SheetFooter>
      )}
      {dialog?.kind === "details" && data && (
        <DetailsDialog
          name={row.name}
          current={details}
          c={c}
          pc={pc}
          locale={locale}
          currencies={currencies}
          onClose={() => setDialog(null)}
          onSaved={(m) => {
            setDialog(null);
            toast.success(m);
            changed();
          }}
        />
      )}
      {dialog?.kind === "work" && (
        <WorkDialog
          work={dialog.work}
          company={none ? null : row.name}
          c={c}
          wc={wc}
          locale={locale}
          today={today}
          currencies={currencies}
          onClose={() => setDialog(null)}
          onSaved={(m) => {
            setDialog(null);
            toast.success(m);
            changed();
          }}
        />
      )}
    </>
  );
}

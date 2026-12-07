"use client";

import * as React from "react";
import { openWithSharedTitle } from "@/components/app/v2/ui/shared-title";
import { BellPlus, ChevronDown, Ellipsis, ExternalLink, NotebookPen, Trash2 } from "lucide-react";
import { Row } from "@/components/app/v2/ui/row";
import { Button } from "@/components/app/v2/ui/button";
import { Menu, MenuContent, MenuGroup, MenuItem, MenuLabel, MenuSeparator, MenuTrigger } from "@/components/app/v2/ui/menu";
import { StatusDot } from "@/components/app/v2/ui/count-filters";
import { Tip } from "@/components/app/v2/ui/tip";
import type { TipBinding } from "@/components/app/v2/hooks/tips";
import { fmtDate, fmtTime } from "@/lib/app/format";
import { moveTargets, statusNote, STATUS_DOT, type AppsRow } from "@/lib/app/applications-view";
import type { ApplicationStatus } from "@/lib/app/profile-schema";
import type { APPLICATIONS_COPY } from "@/lib/app/copy-applications";

type C = (typeof APPLICATIONS_COPY)["en"];

export type AppRowData = AppsRow & {
  /** Where the row goes: the job in Vagas v2 (`/jobs?job=`), or the posting outside the App (new tab). */
  href: string | null;
  external: boolean;
  notes: string | null;
};

const fill = (s: string, v: Record<string, string | number>) => s.replace(/\{(\w+)\}/g, (_, k) => String(v[k] ?? ""));

/**
 * One application in the grouped list (APP-519): title; meta = company · date (`fmtDate list`) · status note (warn for
 * "no reply"); on the right the status button (secondary sm, current stage + chevron → "Mover para") and ⋯ (Abrir vaga,
 * Nota, Lembrete, Apagar) in `hoverActions`. Clicking the row opens the application panel (`?app=id`, APP-520).
 */
export function ApplicationRow({
  row,
  c,
  locale,
  now,
  timeZone,
  leaving,
  onMove,
  onNote,
  onReminder,
  onRemove,
  onOpenJob,
  onOpen,
  statusTip,
}: {
  row: AppRowData;
  c: C;
  locale: string;
  now: Date;
  timeZone?: string | null;
  leaving?: boolean;
  onMove: (row: AppRowData, to: ApplicationStatus) => void;
  onNote: (row: AppRowData) => void;
  onReminder: (row: AppRowData) => void;
  onRemove: (row: AppRowData) => void;
  onOpenJob: (href: string) => void;
  /** Opens the application panel (`?app=id`, APP-520). */
  onOpen: (row: AppRowData) => void;
  /** APP-536: the "change the status here" tip, pointing at this row's status button (first row only). */
  statusTip?: TipBinding;
}) {
  const t = c.v2;
  const note = statusNote(row, now);
  const noteNode =
    note?.kind === "noReply" ? (
      <span key="n" className="text-v2-warn">{fill(t.noReply, { n: note.days })}</span>
    ) : note?.kind === "event" ? (
      fill(t.event[note.event], { when: `${fmtDate(note.at, "detail", locale, { timeZone, now })}, ${fmtTime(note.at, locale, { timeZone })}` })
    ) : note?.kind === "prepared" ? (
      t.prepared
    ) : null;
  const meta = [row.company, fmtDate(row.lastChangeAt, "list", locale, { timeZone, now }), noteNode].filter(Boolean) as React.ReactNode[];
  const status = c.status[row.status];

  const statusTrigger = (
    <MenuTrigger asChild>
      <Button variant="secondary" size="sm" className="v2-app-status justify-between @min-[560px]/app:min-w-[136px]" aria-label={`${status}, ${t.changeStatus}`}>
        {/* Below 560 px the group header already names the stage: the button keeps its dot and chevron and the
            title gets the room (the stage stays in the accessible name). */}
        <span className="inline-flex min-w-0 items-center gap-1.5">
          <StatusDot tone={STATUS_DOT[row.status]} />
          <span className="v2-hide-narrow">{status}</span>
        </span>
        <ChevronDown aria-hidden />
      </Button>
    </MenuTrigger>
  );

  return (
    <Row
      data-app-id={row.id}
      data-flip-group={row.status}
      className={leaving ? "v2-removing" : undefined}
      title={row.title}
      meta={meta}
      onClick={(e: React.MouseEvent<HTMLElement>) => openWithSharedTitle(e.currentTarget, () => onOpen(row))}
      trailing={
        <Menu>
          {statusTip ? <Tip {...statusTip} side="bottom" align="end">{statusTrigger}</Tip> : statusTrigger}
          <StatusMenuContent status={row.status} c={c} onSelect={(to) => onMove(row, to)} />
        </Menu>
      }
      hoverActions={
        <Menu>
          <MenuTrigger asChild>
            <Button variant="icon" aria-label={fill(t.rowMenu, { t: row.title })}>
              <Ellipsis aria-hidden />
            </Button>
          </MenuTrigger>
          <MenuContent>
            {row.href && (
              <MenuItem
                icon={<ExternalLink />}
                onSelect={() => (row.external ? window.open(row.href!, "_blank", "noopener,noreferrer") : onOpenJob(row.href!))}
              >
                {t.openJob}
              </MenuItem>
            )}
            <MenuItem icon={<NotebookPen />} onSelect={() => onNote(row)}>
              {t.note}
            </MenuItem>
            <MenuItem icon={<BellPlus />} onSelect={() => onReminder(row)}>
              {t.reminder}
            </MenuItem>
            <MenuSeparator />
            <MenuItem danger icon={<Trash2 />} onSelect={() => onRemove(row)}>
              {t.remove}
            </MenuItem>
          </MenuContent>
        </Menu>
      }
    />
  );
}

/**
 * "Mover para" (the other live stages) then "Encerrar como" (the closed outcomes): the same menu on the row's status
 * button, on the board card (button or the M key) and in the application panel's header (APP-520).
 */
export function StatusMenuContent({ status, c, onSelect }: { status: ApplicationStatus; c: C; onSelect: (to: ApplicationStatus) => void }) {
  const t = c.v2;
  const targets = moveTargets(status);
  return (
    <MenuContent>
      <MenuLabel>{t.moveTo}</MenuLabel>
      <MenuGroup>
        {targets.live.map((s) => (
          <MenuItem key={s} icon={<StatusDot tone={STATUS_DOT[s]} />} onSelect={() => onSelect(s)}>
            {c.status[s]}
          </MenuItem>
        ))}
      </MenuGroup>
      <MenuSeparator />
      <MenuLabel>{t.closeAs}</MenuLabel>
      <MenuGroup>
        {targets.closed.map((s) => (
          <MenuItem key={s} icon={<StatusDot tone="closed" />} onSelect={() => onSelect(s)}>
            {c.status[s]}
          </MenuItem>
        ))}
      </MenuGroup>
    </MenuContent>
  );
}

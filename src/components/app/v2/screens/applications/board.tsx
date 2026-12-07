"use client";

import * as React from "react";
import { useFlip } from "@/components/app/v2/hooks/use-flip";
import { ArrowRightLeft, MoveHorizontal } from "lucide-react";
import { Button } from "@/components/app/v2/ui/button";
import { Menu, MenuTrigger } from "@/components/app/v2/ui/menu";
import { StatusDot } from "@/components/app/v2/ui/count-filters";
import { useEdgeFade } from "@/components/app/v2/hooks/use-edge-fade";
import { fmtDate } from "@/lib/app/format";
import { boardColumns, STATUS_DOT } from "@/lib/app/applications-view";
import type { ApplicationStatus } from "@/lib/app/profile-schema";
import type { APPLICATIONS_COPY } from "@/lib/app/copy-applications";
import { StatusMenuContent, type AppRowData } from "./application-row";

type C = (typeof APPLICATIONS_COPY)["en"];

const fill = (s: string, v: Record<string, string | number>) => s.replace(/\{(\w+)\}/g, (_, k) => String(v[k] ?? ""));

/** Pressing M on a card opens its "Mover para" menu (APP-520 §3). Exported for the keyboard test. */
export const isMoveKey = (e: Pick<KeyboardEvent, "key" | "altKey" | "ctrlKey" | "metaKey">) => (e.key === "m" || e.key === "M") && !e.altKey && !e.ctrlKey && !e.metaKey;

/**
 * Candidaturas › Quadro (APP-520), only at ≥ 900 px of App width.
 *
 * - One column per live stage in pipeline order (Guardada → A trabalhar); closed applications stay in the list
 *   ("N encerradas na lista"). The board scrolls only inside itself (with the edge fade): the page never does.
 * - Empty columns are 56 px with the name on its side; while a card is dragged they open up and say "Arrasta para aqui".
 * - Drag a card onto a column, or use the keyboard: Enter opens the panel, M (or the ⇄ button) opens "Mover para".
 *   Both call the same `onMove`: one announcement, the toast ("Movida para Y" with Desfazer, then "Reposta"), which
 *   sonner reads out; the board has no second live region (APP-520 QA M1).
 */
export function ApplicationsBoard({
  rows,
  closedCount,
  stage,
  c,
  locale,
  now,
  timeZone,
  leaving,
  onMove,
  onOpen,
  onShowClosed,
}: {
  rows: AppRowData[];
  closedCount: number;
  /** Funnel filter (`?st=`): only that column. */
  stage: ApplicationStatus | null;
  c: C;
  locale: string;
  now: Date;
  timeZone?: string | null;
  leaving: string | null;
  onMove: (row: AppRowData, to: ApplicationStatus) => void;
  onOpen: (row: AppRowData) => void;
  onShowClosed: () => void;
}) {
  const t = c.v2.board;
  const ref = React.useRef<HTMLDivElement>(null);
  useFlip(ref, "data-bcard"); // motion M6: a card that changes column travels there
  const columns = boardColumns(rows, stage);
  const fade = useEdgeFade(ref, columns.map((col) => `${col.status}:${col.rows.length}`).join(","));
  const [dragging, setDragging] = React.useState<string | null>(null);
  const [drop, setDrop] = React.useState<ApplicationStatus | null>(null);
  const [menuFor, setMenuFor] = React.useState<string | null>(null);
  const byId = React.useMemo(() => new Map(rows.map((r) => [r.id, r])), [rows]);

  const end = () => {
    setDragging(null);
    setDrop(null);
  };

  return (
    <div className="flex flex-col gap-2">
      <div
        ref={ref}
        role="region"
        aria-label={t.label}
        // Focusable only when it overflows, so the keyboard can scroll it (axe scrollable-region-focusable).
        tabIndex={fade ? 0 : undefined}
        aria-describedby={fade ? "board-scroll-hint" : undefined}
        className="v2-board v2-edge-fade"
        data-fade={fade}
        data-dragging={dragging ? "" : undefined}
      >
        {columns.map((col) => (
          <section
            key={col.status}
            className="v2-bcol"
            aria-labelledby={`bcol-${col.status}`}
            data-empty={col.rows.length === 0 ? "" : undefined}
            data-drop={drop === col.status ? "" : undefined}
            onDragOver={(e) => {
              if (!dragging) return;
              e.preventDefault();
              e.dataTransfer.dropEffect = "move";
              if (drop !== col.status) setDrop(col.status);
            }}
            onDragLeave={(e) => {
              if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setDrop((d) => (d === col.status ? null : d));
            }}
            onDrop={(e) => {
              e.preventDefault();
              const row = byId.get(e.dataTransfer.getData("text/plain") || dragging || "");
              end();
              if (row && row.status !== col.status) onMove(row, col.status);
            }}
          >
            <h3 id={`bcol-${col.status}`} className="v2-bcol-h">
              <StatusDot tone={STATUS_DOT[col.status]} />
              <span>{c.status[col.status]}</span>
              <span className="v2-bcol-n num">{col.rows.length}</span>
            </h3>
            {col.rows.length === 0 ? (
              <p className="v2-bcol-drop">{t.dropHere}</p>
            ) : (
              <ul className="v2-bcards">
                {col.rows.map((r) => (
                  <li
                    key={r.id}
                    className="v2-bcard"
                    data-bcard={r.id}
                    data-flip-group={r.status}
                    draggable
                    data-dragging={dragging === r.id ? "" : undefined}
                    data-leaving={leaving === r.id ? "" : undefined}
                    onDragStart={(e) => {
                      e.dataTransfer.setData("text/plain", r.id);
                      e.dataTransfer.effectAllowed = "move";
                      setDragging(r.id);
                    }}
                    onDragEnd={end}
                  >
                    <button
                      type="button"
                      className="v2-bcard-hit"
                      aria-describedby="bcard-hint"
                      onClick={() => onOpen(r)}
                      onKeyDown={(e) => {
                        if (isMoveKey(e)) {
                          e.preventDefault();
                          setMenuFor(r.id);
                        }
                      }}
                    >
                      {r.title}
                    </button>
                    <span className="v2-bcard-meta">{[r.company, fmtDate(r.lastChangeAt, "list", locale, { timeZone, now })].filter(Boolean).join(" · ")}</span>
                    <Menu open={menuFor === r.id} onOpenChange={(o) => setMenuFor(o ? r.id : null)}>
                      <MenuTrigger asChild>
                        <Button variant="icon" size="sm" className="v2-bcard-move" aria-label={`${t.moveTo}: ${r.title}`}>
                          <ArrowRightLeft aria-hidden />
                        </Button>
                      </MenuTrigger>
                      <StatusMenuContent status={r.status} c={c} onSelect={(to) => onMove(r, to)} />
                    </Menu>
                  </li>
                ))}
              </ul>
            )}
          </section>
        ))}
      </div>
      {fade && (
        <p id="board-scroll-hint" className="v2-caption v2-board-hint">
          <MoveHorizontal aria-hidden />
          {t.scrollHint}
        </p>
      )}
      <p id="bcard-hint" className="sr-only">
        {t.cardHint}
      </p>
      {closedCount > 0 && !stage && (
        <p className="v2-caption">
          {closedCount === 1 ? t.closedNoteOne : fill(t.closedNote, { n: closedCount })} ·{" "}
          <Button variant="link" size="sm" className="v2-bcard-more" onClick={onShowClosed}>
            {t.openList}
          </Button>
        </p>
      )}
    </div>
  );
}

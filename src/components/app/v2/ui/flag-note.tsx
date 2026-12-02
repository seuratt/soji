"use client";

import * as React from "react";
import { CircleHelp } from "lucide-react";
import { Button } from "./button";
import { cn } from "@/lib/utils";

/**
 * FlagNote (APP-557/558): names the AI wrote that the checker could not find in the person's CV ("names to confirm").
 * Never a block: the person confirms ("Está certo") or edits the text. Each name shows as a marked word with an icon and
 * the words "nome por confirmar" for screen readers — never colour alone — then one short card per open name.
 *
 * - `FlaggedText`: a read-only text with the open names marked (reasons, CV changes).
 * - `FlagNote`: the line "Nomes por confirmar: «X», «Y»" (for editable boxes, where text cannot be marked) and the cards.
 * - `FlagNotice`: the small, non-blocking count ("Tens 2 nomes por confirmar.").
 * - `NotVerifiedLine`: the verifier could not check the text ("revê-o antes de usar").
 */
export type FlagItem = { id: string; text: string; confirmed: boolean };
export type FlagLabels = { line: string; mark: string; card: string; ok: string; edit: string; noticeOne: string; noticeMany: string; confirmed: string; error: string };
const fill = (s: string, v: Record<string, string | number>) => s.replace(/\{(\w+)\}/g, (m, k: string) => (k in v ? String(v[k]) : m));

export function FlagMark({ children, label }: { children: React.ReactNode; label: string }) {
  return (
    <mark className="v2-flag-mark">
      <CircleHelp aria-hidden className="v2-flag-icon" />
      {children}
      <span className="sr-only"> ({label})</span>
    </mark>
  );
}

/** A text with the open names marked (split by the caller with `splitFlagged`). */
export function FlaggedText({ parts, label, className }: { parts: { text: string; flag?: { id: string } }[]; label: string; className?: string }) {
  return (
    <span className={className}>
      {parts.map((p, i) =>
        p.flag ? (
          <FlagMark key={i} label={label}>
            {p.text}
          </FlagMark>
        ) : (
          <React.Fragment key={i}>{p.text}</React.Fragment>
        ),
      )}
    </span>
  );
}

export function FlagNote({ flags, labels, onConfirm, onEdit, busy, className }: { flags: FlagItem[]; labels: FlagLabels; onConfirm: (id: string) => Promise<boolean>; onEdit?: (id: string) => void; busy?: string | null; className?: string }) {
  const open = flags.filter((f) => !f.confirmed);
  const [said, setSaid] = React.useState("");
  if (!flags.length) return null;
  return (
    <div className={cn("v2-flag-note", className)} data-slot="v2-flag-note">
      {open.length > 0 && (
        <p className="v2-meta">
          {labels.line}{" "}
          {open.map((f, i) => (
            <React.Fragment key={f.id}>
              {i > 0 && ", "}
              <FlagMark label={labels.mark}>«{f.text}»</FlagMark>
            </React.Fragment>
          ))}
        </p>
      )}
      {open.map((f) => (
        <div key={f.id} className="v2-flag-card" role="group" aria-label={f.text} aria-busy={busy === f.id || undefined}>
          <p className="v2-body">{fill(labels.card, { x: f.text })}</p>
          <div className="flex flex-wrap gap-2">
            <Button
              size="sm"
              variant="secondary"
              loading={busy === f.id}
              // Announced only after the server saved it (same rule as accept/decline, QA M3).
              onClick={() => void onConfirm(f.id).then((ok) => setSaid(ok ? fill(labels.confirmed, { x: f.text }) : labels.error))}
            >
              {labels.ok}
            </Button>
            {onEdit && (
              <Button size="sm" variant="ghost" onClick={() => onEdit(f.id)}>
                {labels.edit}
              </Button>
            )}
          </div>
        </div>
      ))}
      <p className="sr-only" role="status" aria-live="polite">
        {said}
      </p>
    </div>
  );
}

/** "Tens N nomes por confirmar." — information only; nothing is blocked. */
export function FlagNotice({ count, labels, className }: { count: number; labels: Pick<FlagLabels, "noticeOne" | "noticeMany">; className?: string }) {
  if (count <= 0) return null;
  return (
    <p className={cn("v2-meta inline-flex items-center gap-1.5", className)}>
      <CircleHelp aria-hidden className="size-4 shrink-0 text-v2-fg-3" />
      {count === 1 ? labels.noticeOne : fill(labels.noticeMany, { n: count })}
    </p>
  );
}

/** The verifier could not check the text ("not_verified"): one gentle line, information only (never a name to confirm). */
export function NotVerifiedLine({ text, className }: { text: string; className?: string }) {
  return (
    <p className={cn("v2-meta inline-flex items-start gap-1.5", className)}>
      <CircleHelp aria-hidden className="mt-0.5 size-4 shrink-0 text-v2-fg-3" />
      {text}
    </p>
  );
}

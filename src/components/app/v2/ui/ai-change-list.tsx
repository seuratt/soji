"use client";

import * as React from "react";
import { Segmented } from "./segmented";
import { Button } from "./button";
import { cn } from "@/lib/utils";

/**
 * AiChangeList (APP-557/558): what the AI changed in a CV, one card per field, each with "Aceitar / Recusar". Before and
 * after are text (a list when the field is a list), the reason is the AI's own when it gave one, else what kind of change it
 * is (never an invented reason). Declining only changes the new version; the caller says so.
 *
 * Fix round 1:
 * - M3: the caller announces the result (`status`, in a polite live region) only after the server confirmed it.
 * - Lead 1: a card the person edited by hand (`edited`) asks first: "As tuas edições manuais nesta função perdem-se".
 * - I1: `readOnly` shows the cards without a choice (a CV in another language is decided as a whole by the caller).
 */
export type AiChangeItem = { id: string; title: string; before: string[]; after: string[]; why: string; accepted: boolean; edited?: boolean };
export type AiChangeListLabels = {
  accept: string;
  decline: string;
  accepted: string;
  declined: string;
  before: string;
  after: string;
  why: string;
  empty: string;
  editedWarn: string;
  editedGo: string;
  cancel: string;
};

function Lines({ items, list, render }: { items: string[]; list: boolean; render?: (t: string) => React.ReactNode }) {
  const show = (t: string) => (render ? render(t) : t);
  if (!items.length) return <p className="v2-meta">—</p>;
  return list ? (
    <ul className="v2-ai-change-lines">
      {items.map((x, i) => (
        <li key={i} className="v2-body">
          {show(x)}
        </li>
      ))}
    </ul>
  ) : (
    <p className="v2-body">{show(items[0]!)}</p>
  );
}

export function AiChangeList({
  items,
  labels,
  onDecide,
  busy,
  status,
  readOnly,
  renderText,
  className,
}: {
  items: AiChangeItem[];
  labels: AiChangeListLabels;
  onDecide: (id: string, accept: boolean) => void;
  busy?: string | null;
  /** Announced politely; set by the caller once the server answered (or failed). */
  status?: string;
  readOnly?: boolean;
  /** APP-557 · renders the AI's text (after, why) with marks, e.g. names to confirm (FlaggedText). */
  renderText?: (text: string) => React.ReactNode;
  className?: string;
}) {
  const [asking, setAsking] = React.useState<{ id: string; accept: boolean } | null>(null);
  if (!items.length) return <p className={cn("v2-meta", className)}>{labels.empty}</p>;
  return (
    <div className={cn("v2-ai-changes", className)} data-slot="v2-ai-change-list">
      <ul className="flex flex-col gap-3">
        {items.map((c) => {
          const list = c.before.length > 1 || c.after.length > 1;
          return (
            <li key={c.id} className="v2-ai-change" data-declined={c.accepted ? undefined : ""} aria-busy={busy === c.id || undefined}>
              <div className="v2-ai-change-head">
                <p className="v2-label">{c.title}</p>
                {!readOnly && (
                  <Segmented
                    size="sm"
                    ariaLabel={c.title}
                    value={c.accepted ? "yes" : "no"}
                    onChange={(v) => {
                      const accept = v === "yes";
                      if (c.edited) setAsking({ id: c.id, accept });
                      else onDecide(c.id, accept);
                    }}
                    options={[
                      { value: "yes", label: labels.accept },
                      { value: "no", label: labels.decline },
                    ]}
                  />
                )}
              </div>
              {asking?.id === c.id && (
                <div className="v2-ai-cost" role="group" aria-label={labels.editedWarn}>
                  <p className="v2-body">{labels.editedWarn}</p>
                  <div className="flex flex-wrap justify-end gap-2">
                    <Button size="sm" variant="secondary" onClick={() => setAsking(null)}>
                      {labels.cancel}
                    </Button>
                    <Button
                      size="sm"
                      onClick={() => {
                        setAsking(null);
                        onDecide(c.id, asking.accept);
                      }}
                    >
                      {labels.editedGo}
                    </Button>
                  </div>
                </div>
              )}
              <div className="v2-ai-change-body">
                <div>
                  <p className="v2-caption uppercase tracking-wide text-v2-fg-3">{labels.before}</p>
                  <Lines items={c.before} list={list} />
                </div>
                <div className="v2-ai-change-after">
                  <p className="v2-caption uppercase tracking-wide text-v2-fg-3">{labels.after}</p>
                  <Lines items={c.after} list={list} render={renderText} />
                </div>
              </div>
              <p className="v2-meta">
                <span className="text-v2-fg-2">{labels.why}:</span> {renderText ? renderText(c.why) : c.why}
              </p>
              {!c.accepted && <p className="v2-meta text-v2-fg-2">{labels.declined}</p>}
            </li>
          );
        })}
      </ul>
      <p className="sr-only" role="status" aria-live="polite">
        {status ?? ""}
      </p>
    </div>
  );
}

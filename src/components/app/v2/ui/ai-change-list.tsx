"use client";

import * as React from "react";
import { Segmented } from "./segmented";
import { cn } from "@/lib/utils";

/**
 * AiChangeList (APP-557/558): what the AI changed in a CV, one card per field, each with "Aceitar / Recusar". Before and
 * after are text (a list when the field is a list), the reason is the AI's own when it gave one, else what kind of change it
 * is (never an invented reason). Declining is announced (`aria-live`) and only changes the new version; the caller says so.
 */
export type AiChangeItem = { id: string; title: string; before: string[]; after: string[]; why: string; accepted: boolean };
export type AiChangeListLabels = { accept: string; decline: string; accepted: string; declined: string; before: string; after: string; why: string; empty: string };

function Lines({ items, list }: { items: string[]; list: boolean }) {
  if (!items.length) return <p className="v2-meta">—</p>;
  return list ? (
    <ul className="v2-ai-change-lines">
      {items.map((x, i) => (
        <li key={i} className="v2-body">
          {x}
        </li>
      ))}
    </ul>
  ) : (
    <p className="v2-body">{items[0]}</p>
  );
}

export function AiChangeList({ items, labels, onDecide, busy, className }: { items: AiChangeItem[]; labels: AiChangeListLabels; onDecide: (id: string, accept: boolean) => void; busy?: string | null; className?: string }) {
  const [said, setSaid] = React.useState("");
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
                <Segmented
                  size="sm"
                  ariaLabel={c.title}
                  value={c.accepted ? "yes" : "no"}
                  onChange={(v) => {
                    onDecide(c.id, v === "yes");
                    setSaid(`${c.title}: ${v === "yes" ? labels.accepted : labels.declined}`);
                  }}
                  options={[
                    { value: "yes", label: labels.accept },
                    { value: "no", label: labels.decline },
                  ]}
                />
              </div>
              <div className="v2-ai-change-body">
                <div>
                  <p className="v2-caption uppercase tracking-wide text-v2-fg-3">{labels.before}</p>
                  <Lines items={c.before} list={list} />
                </div>
                <div>
                  <p className="v2-caption uppercase tracking-wide text-v2-fg-3">{labels.after}</p>
                  <Lines items={c.after} list={list} />
                </div>
              </div>
              <p className="v2-meta">
                <span className="text-v2-fg-2">{labels.why}:</span> {c.why}
              </p>
              {!c.accepted && <p className="v2-meta text-v2-fg-2">{labels.declined}</p>}
            </li>
          );
        })}
      </ul>
      <p className="sr-only" role="status" aria-live="polite">
        {said}
      </p>
    </div>
  );
}

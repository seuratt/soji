"use client";

import * as React from "react";
import { Segmented } from "./segmented";
import { Field, Input } from "./field";
import { cn } from "@/lib/utils";

/**
 * GapCard (APP-557, A3): one thing the role asks for that the CV does not show — "A vaga pede SQL e o teu CV não mostra.
 * Tens?" — answered with "Sim, onde usei" (then one short sentence) or "Não". Nothing enters the CV from here; the caller
 * stores the answer and offers "Gerar de novo com isto". The sentence is saved on blur.
 */
export type GapValue = { has: boolean | null; where: string };
/** `answerName`: the radio group's own short name (QA R2-M2: the question is the group's name, read once). */
export type GapCardLabels = { yes: string; no: string; where: string; wherePlaceholder: string; whereNeeded: string; answerName: string };

export function GapCard({
  question,
  why,
  value,
  labels,
  onChange,
  onCommit,
  error,
  className,
}: {
  question: string;
  why?: string;
  value: GapValue;
  labels: GapCardLabels;
  onChange: (v: GapValue) => void;
  onCommit: (v: GapValue) => void;
  /** The server refused this answer (e.g. contact data in it, QA M1): shown on its own field; the others are kept. */
  error?: string;
  className?: string;
}) {
  const qid = React.useId();
  const [touched, setTouched] = React.useState(false);
  const needs = value.has === true && touched && !value.where.trim();
  return (
    <div className={cn("v2-gap-card", className)} role="group" aria-labelledby={qid} data-slot="v2-gap-card">
      <p id={qid} className="v2-label">
        {question}
      </p>
      {why && <p className="v2-meta">{why}</p>}
      <Segmented
        size="sm"
        ariaLabel={labels.answerName}
        value={value.has === true ? "yes" : value.has === false ? "no" : ("" as "yes")}
        onChange={(v) => {
          const next = { has: v === "yes", where: v === "yes" ? value.where : "" };
          onChange(next);
          if (v === "no") onCommit(next);
        }}
        options={[
          { value: "yes", label: labels.yes },
          { value: "no", label: labels.no },
        ]}
      />
      {value.has === true && (
        <Field label={labels.where} error={error ?? (needs ? labels.whereNeeded : undefined)}>
          <Input
            maxLength={300}
            value={value.where}
            placeholder={labels.wherePlaceholder}
            onChange={(e) => onChange({ has: true, where: e.target.value })}
            onBlur={() => {
              setTouched(true);
              if (value.where.trim()) onCommit(value);
            }}
          />
        </Field>
      )}
    </div>
  );
}

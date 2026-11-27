"use client";

import * as React from "react";
import { AlertTriangle, CircleAlert, ShieldQuestion } from "lucide-react";
import { PageHeader } from "@/components/app/v2/ui/page-header";
import { Section } from "@/components/app/v2/ui/section";
import { Panel } from "@/components/app/v2/ui/panel";
import { Chip, type ChipTone } from "@/components/app/v2/ui/chip";
import { Button } from "@/components/app/v2/ui/button";
import { Field, Textarea } from "@/components/app/v2/ui/field";
import { checkOffer, SCAM_SOURCES, type ScamResult, type Severity } from "@/lib/tools/scam-check";
import type { ToolsCopy } from "@/lib/tools/copy";
import { fillC, type PagesCV2Copy } from "@/lib/app/copy-pages-c-v2";

type C = ToolsCopy["scam"];
type V = PagesCV2Copy["scam"];

const SEV: Record<Severity, ChipTone> = { high: "no", medium: "warn", low: "neutral" };

/** Pure: the short live announcement, e.g. "Risco baixo · 2 avisos". Tested. */
export function scamSummary(r: ScamResult, c: Pick<C, "levels">, v: Pick<V, "count">): string {
  const n = r.signals.length;
  const count = n === 0 ? v.count.none : n === 1 ? v.count.one : v.count.other.replace("{n}", String(n));
  return `${c.levels[r.level]} · ${count}`;
}

/**
 * Verificar proposta v2 (APP-532 C): the same browser-only check as the public tool (`checkOffer`; the text is never sent).
 * `?job=<slug>` (from the job panel's ⋯, APP-517) pastes that ad and runs the check once.
 */
export function ScamCheckScreen({ c, v, prefill, jobMissing = false }: { c: C; v: V; prefill: { title: string; text: string } | null; jobMissing?: boolean }) {
  const [text, setText] = React.useState(prefill?.text ?? "");
  const [result, setResult] = React.useState<ScamResult | null>(() => (prefill?.text.trim() ? checkOffer(prefill.text) : null));
  const [said, setSaid] = React.useState("");
  const textRef = React.useRef<HTMLTextAreaElement>(null);
  const run = (t: string) => {
    const r = t.trim() ? checkOffer(t) : null;
    setResult(r);
    // QA M4: a short live summary; the details stay in the page (not inside the live region).
    setSaid(r ? scamSummary(r, c, v) : "");
  };

  return (
    <>
      <PageHeader title={c.title} description={c.intro} />
      <Panel>
        <form
          className="v2-form-stack"
          onSubmit={(e) => {
            e.preventDefault();
            run(text);
          }}
        >
          {prefill && <p className="v2-meta">{fillC(v.fromJob, { title: prefill.title })}</p>}
          {jobMissing && !prefill && <p className="v2-meta">{v.jobMissing}</p>}
          <Field label={c.label} id="scam-text" hint={c.privacy}>
            <Textarea ref={textRef} rows={8} maxLength={20000} value={text} placeholder={c.placeholder} onChange={(e) => setText(e.target.value)} />
          </Field>
          <div className="v2-form-actions v2-form-actions--start">
            <Button type="submit" disabledReason={!text.trim() ? v.pasteFirst : undefined}>
              {v.run}
            </Button>
            <Button
              type="button"
              variant="secondary"
              onClick={() => {
                setText(c.exampleText);
                run(c.exampleText);
              }}
            >
              {c.example}
            </Button>
            {text && (
              <Button
                type="button"
                variant="ghost"
                onClick={() => {
                  setText("");
                  setResult(null);
                  setSaid("");
                  textRef.current?.focus();
                }}
              >
                {c.clear}
              </Button>
            )}
          </div>
        </form>
      </Panel>

      <p className="v2-sr-only" aria-live="polite">
        {said}
      </p>
      <div>
        {result && (
          <Section
            title={
              <span className={`v2-scam-level v2-scam-level--${result.level}`}>
                {result.level === "high" ? <AlertTriangle aria-hidden /> : result.level === "low" ? <CircleAlert aria-hidden /> : <ShieldQuestion aria-hidden />}
                {c.levels[result.level]}
              </span>
            }
          >
            <p className="v2-body v2-tools-muted v2-scam-body">{c.levelBody[result.level]}</p>
            {result.signals.length > 0 && (
              <ul className="v2-scam-signals" aria-label={v.signals}>
                {result.signals.map((s) => (
                  <li key={s.id} className="v2-scam-signal">
                    <p className="v2-scam-signal-head">
                      <Chip tone={SEV[s.severity]} size="sm">
                        {c.severity[s.severity]}
                      </Chip>
                      <span className="v2-label">{c.signals[s.id].title}</span>
                    </p>
                    <p className="v2-body v2-tools-muted">{c.signals[s.id].body}</p>
                    <p className="v2-caption">
                      {v.found} <q>{s.match}</q>
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </Section>
        )}
      </div>

      <Section title={c.always.title}>
        <Panel>
          <ul className="v2-prose">
            {c.always.items.map((x) => (
              <li key={x}>{x}</li>
            ))}
          </ul>
          <div className="v2-tools-note v2-caption">
            <p>
              {c.sources}{" "}
              <a href={SCAM_SOURCES.ftc} target="_blank" rel="noopener noreferrer" className="v2-inline-link">
                {c.sourceFtc}
              </a>
              {" · "}
              <a href={SCAM_SOURCES.ic3} target="_blank" rel="noopener noreferrer" className="v2-inline-link">
                {c.sourceIc3}
              </a>
            </p>
            <p>{c.disclaimer}</p>
            <p>{c.report}</p>
          </div>
        </Panel>
      </Section>
    </>
  );
}

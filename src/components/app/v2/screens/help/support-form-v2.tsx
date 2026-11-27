"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { sendSupportOpening, sendSupportReply } from "@/app/actions/app-support";
import { Button } from "@/components/app/v2/ui/button";
import { Field, Input, Textarea } from "@/components/app/v2/ui/field";
import { Select } from "@/components/app/v2/ui/select";
import type { SupportCopy } from "@/lib/app/copy-support";
import { SUPPORT_CATEGORIES } from "@/lib/app/support-data";
import { useNavigate } from "@/components/app/v2/hooks/use-navigate";

type Feedback = "INVALID" | "SIGNED_OUT" | "RESOLVED" | "INTAKE_PAUSED" | "FAILED" | "SENT";

export type SupportFormV2Props = {
  copy: SupportCopy;
  base: string;
  signInHref: string;
} & (
  | { ticketId: string }
  | {
      ticketId?: never;
      context?: { kind: keyof SupportCopy["contexts"]; id: string };
      previous?: { id: string; subject: string; category: string };
      defaultCategory?: string;
      backLabel: string;
    }
);

/**
 * Support form v2 (APP-532 part A): same server actions, idempotency key and messages as v1's SupportForm, rebuilt with
 * the library (Select, Input, Textarea in Fields; errors by the field; one primary "Enviar").
 */
export function SupportFormV2(props: SupportFormV2Props) {
  const { copy: c, base, signInHref, ticketId } = props;
  const router = useRouter();
  const nav = useNavigate();
  const isReply = ticketId !== undefined;
  const [pending, start] = React.useTransition();
  const [feedback, setFeedback] = React.useState<Feedback>();
  const [category, setCategory] = React.useState<string>(!isReply ? (props.previous?.category ?? props.defaultCategory ?? "") : "");
  const [subject, setSubject] = React.useState("");
  const [body, setBody] = React.useState("");
  const busy = React.useRef(false);
  const lastAttempt = React.useRef<{ signature: string; key: string } | null>(null);
  const errors = { INVALID: isReply ? c.invalidReply : c.invalid, SIGNED_OUT: c.signedOut, RESOLVED: c.expired, INTAKE_PAUSED: c.intakePaused, FAILED: c.failed };
  const fieldErr = feedback === "INVALID";

  const submit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (busy.current) return;
    const b = body.trim();
    const s = subject.trim();
    if (!b || (!isReply && (!s || !category))) {
      setFeedback("INVALID");
      const first = !isReply && !category ? "support-category" : !isReply && !s ? "support-subject" : "support-message";
      requestAnimationFrame(() => document.getElementById(first)?.focus());
      return;
    }
    const input = isReply ? { body: b } : { category, subject: s, body: b, context: props.context, previousTicketId: props.previous?.id };
    const signature = JSON.stringify(input);
    const requestKey = lastAttempt.current?.signature === signature ? lastAttempt.current.key : crypto.randomUUID();
    lastAttempt.current = { signature, key: requestKey };
    busy.current = true;
    setFeedback(undefined);
    start(async () => {
      try {
        const result = isReply ? await sendSupportReply(ticketId, { ...input, requestKey }) : await sendSupportOpening({ ...input, requestKey });
        if (!result.ok) return void setFeedback(result.code);
        lastAttempt.current = null;
        setFeedback("SENT");
        if (isReply) {
          setBody("");
          router.refresh();
        } else nav.replace(`${base}/${encodeURIComponent(result.id)}?sent=1`);
      } catch {
        setFeedback("FAILED");
      } finally {
        busy.current = false;
      }
    });
  };

  const locked = pending || (!isReply && feedback === "SENT");

  return (
    <form onSubmit={submit} noValidate aria-busy={pending} className="v2-form-stack">
      {!isReply && (
        <>
          <Field label={c.category} id="support-category" required error={fieldErr && !category ? c.categoryHint : undefined}>
            <Select
              name="category"
              value={category}
              onValueChange={setCategory}
              placeholder={c.categoryHint}
              disabled={locked}
              options={SUPPORT_CATEGORIES.map((k) => ({ value: k, label: c.categoryNames[k] }))}
            />
          </Field>
          <Field label={c.subject} id="support-subject" required error={fieldErr && !subject.trim() ? c.subjectHint : undefined}>
            <Input name="subject" maxLength={160} placeholder={c.subjectHint} value={subject} disabled={locked} onChange={(e) => setSubject(e.target.value)} />
          </Field>
        </>
      )}
      <Field label={c.message} id="support-message" required error={fieldErr && !body.trim() ? (isReply ? c.invalidReply : c.openingHint) : undefined}>
        <Textarea name="body" maxLength={5000} rows={isReply ? 4 : 6} placeholder={isReply ? c.replyHint : c.openingHint} value={body} disabled={locked} onChange={(e) => setBody(e.target.value)} />
      </Field>
      {!isReply && (props.context || props.previous) && (
        <div className="v2-help-context">
          <p className="v2-label">{c.context}</p>
          {props.context && <p className="v2-meta">{`${c.contexts[props.context.kind]} · ${props.context.id}`}</p>}
          {props.previous && <p className="v2-meta">{`${c.related} · SA-${props.previous.id.slice(-8)} · ${props.previous.subject}`}</p>}
        </div>
      )}
      <div className="v2-form-actions v2-form-actions--start">
        <Button type="submit" loading={pending} disabled={!isReply && feedback === "SENT"}>
          {isReply ? c.sendReply : c.sendOpening}
        </Button>
        {!isReply && (
          <Button variant="ghost" asChild>
            <a href={base}>{props.backLabel}</a>
          </Button>
        )}
      </div>
      <div role="alert" className="v2-help-alert">
        {feedback && feedback !== "SENT" && feedback !== "INVALID" && (
          <>
            <p className="v2-body">{errors[feedback]}</p>
            {feedback === "SIGNED_OUT" && (
              <a href={signInHref} target="_blank" rel="noopener">
                {c.signIn}
              </a>
            )}
            {feedback === "RESOLVED" && isReply && <a href={`${base}/new?previous=${encodeURIComponent(ticketId)}`}>{c.followUp}</a>}
          </>
        )}
      </div>
      <p role="status" className="v2-meta v2-help-sent">
        {feedback === "SENT" ? (isReply ? c.sentReply : c.sentOpening) : ""}
      </p>
    </form>
  );
}

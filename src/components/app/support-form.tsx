"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState, useTransition, type FormEvent } from "react";
import { sendSupportOpening, sendSupportReply } from "@/app/actions/app-support";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import type { SupportCopy } from "@/lib/app/copy-support";
import { SUPPORT_CATEGORIES } from "@/lib/app/support-data";

type FormProps = {
  copy: SupportCopy;
  base: string;
  signInHref: string;
} & (
  | { ticketId: string }
  | {
      ticketId?: never;
      context?: { kind: keyof SupportCopy["contexts"]; id: string };
      previous?: { id: string; subject: string; category: string };
      /** APP-144: preselected after reading a help article. */
      defaultCategory?: string;
      backLabel: string;
    }
);

type Feedback = "INVALID" | "SIGNED_OUT" | "RESOLVED" | "INTAKE_PAUSED" | "FAILED" | "SENT";

export function SupportForm(props: FormProps) {
  const { copy: c, base, signInHref, ticketId } = props;
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [feedback, setFeedback] = useState<Feedback>();
  const busy = useRef(false);
  const lastAttempt = useRef<{ signature: string; key: string } | null>(null);
  const message = useRef<HTMLTextAreaElement>(null);
  const isReply = ticketId !== undefined;
  const errors = { INVALID: isReply ? c.invalidReply : c.invalid, SIGNED_OUT: c.signedOut, RESOLVED: c.expired, INTAKE_PAUSED: c.intakePaused, FAILED: c.failed };

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy.current) return;
    const form = new FormData(event.currentTarget);
    const body = String(form.get("body") ?? "").trim();
    const subject = String(form.get("subject") ?? "").trim();
    if (!body || (!isReply && !subject)) {
      setFeedback("INVALID");
      return;
    }
    const input = isReply ? { body } : {
      category: form.get("category"), subject, body, context: props.context, previousTicketId: props.previous?.id,
    };
    const signature = JSON.stringify(input);
    const requestKey = lastAttempt.current?.signature === signature ? lastAttempt.current.key : crypto.randomUUID();
    lastAttempt.current = { signature, key: requestKey };
    busy.current = true;
    setFeedback(undefined);

    startTransition(async () => {
      try {
        const result = isReply
          ? await sendSupportReply(ticketId, { ...input, requestKey })
          : await sendSupportOpening({ ...input, requestKey });
        if (!result.ok) {
          setFeedback(result.code);
          return;
        }
        lastAttempt.current = null;
        if (isReply) {
          if (message.current) message.current.value = "";
          setFeedback("SENT");
          router.refresh();
        } else {
          setFeedback("SENT");
          router.replace(`${base}/${encodeURIComponent(result.id)}?sent=1`);
        }
      } catch {
        setFeedback("FAILED");
      } finally {
        busy.current = false;
      }
    });
  }

  return (
    <form onSubmit={submit} className="grid gap-4" aria-busy={pending}>
      <fieldset disabled={pending || (!isReply && feedback === "SENT")} className="grid min-w-0 gap-4">
        {!isReply && (
          <>
            <div className="grid gap-2">
              <Label htmlFor="support-category">{c.category}</Label>
              <select id="support-category" name="category" required defaultValue={props.previous?.category ?? ("defaultCategory" in props ? props.defaultCategory : undefined) ?? ""} className="h-11 min-w-0 w-full rounded-md border bg-background px-3 text-base focus-visible:outline-2 focus-visible:outline-ring md:text-sm">
                <option disabled value="">{c.categoryHint}</option>
                {SUPPORT_CATEGORIES.map((category) => <option key={category} value={category}>{c.categoryNames[category]}</option>)}
              </select>
            </div>
            <div className="grid gap-2">
              <Label htmlFor="support-subject">{c.subject}</Label>
              <Input id="support-subject" name="subject" required maxLength={160} placeholder={c.subjectHint} className="min-h-11" />
            </div>
          </>
        )}
        <div className="grid gap-2">
          <Label htmlFor="support-message" className={isReply ? "sr-only" : undefined}>{c.message}</Label>
          <Textarea id="support-message" name="body" ref={message} required maxLength={5000} rows={4} placeholder={isReply ? c.replyHint : c.openingHint} />
        </div>
        {!isReply && (props.context || props.previous) && (
          <div className="grid gap-1 rounded-lg bg-muted p-3 text-sm">
            <p className="font-medium">{c.context}</p>
            {props.context && <p className="wrap-anywhere">{c.contexts[props.context.kind]} · {props.context.id}</p>}
            {props.previous && <p className="wrap-anywhere">{c.related} · SA-{props.previous.id.slice(-8)} · {props.previous.subject}</p>}
          </div>
        )}
        <div className="flex flex-wrap items-center gap-2">
          {isReply && <p className="mr-auto text-sm text-muted-foreground">{c.team}</p>}
          <Button type="submit" className="min-h-11 bg-brand-button text-white hover:bg-brand-button/90">
            {pending ? c.sending : isReply ? c.sendReply : c.sendOpening}
          </Button>
          {!isReply && <Button asChild variant="outline" className="min-h-11"><Link href={base}>{props.backLabel}</Link></Button>}
        </div>
      </fieldset>
      {feedback && feedback !== "SENT" && (
        <div role="alert" className="grid gap-2 text-sm text-destructive">
          <p>{errors[feedback]}</p>
          {feedback === "SIGNED_OUT" && <Link className="w-fit underline" href={signInHref} target="_blank" rel="noopener">{c.signIn}</Link>}
          {feedback === "RESOLVED" && isReply && <Link className="w-fit underline" href={`${base}/new?previous=${encodeURIComponent(ticketId)}`}>{c.followUp}</Link>}
        </div>
      )}
      <p role="status" className="text-sm text-success empty:sr-only">{feedback === "SENT" ? (isReply ? c.sentReply : c.sentOpening) : ""}</p>
    </form>
  );
}

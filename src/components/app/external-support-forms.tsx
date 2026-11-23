"use client";

import Link from "next/link";
import { useActionState, useRef, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import {
  confirmSupportEmail, replyExternalSupport, requestExternalConversation, resendExternalSupportLink, submitExternalSupport,
} from "@/app/actions/support-external";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import type { ExternalSupportCopy } from "@/lib/app/copy-support-external";
import type { ExternalRequestResult } from "@/lib/app/support-external";

const primary = "min-h-11 w-fit bg-brand-button text-white hover:bg-brand-button/90";
const panel = "grid min-w-0 gap-4 rounded-xl border bg-card p-4 text-card-foreground sm:p-5";

export function SupportFallback({ copy }: { copy: ExternalSupportCopy }) {
  return <p className="text-sm text-muted-foreground">{copy.fallback} <a className="text-brand underline" href="mailto:info@sojistudio.com">info@sojistudio.com</a>.</p>;
}

function Result({ state, c }: { state: ExternalRequestResult | null; c: ExternalSupportCopy }) {
  if (!state) return null;
  if (state === "WAITING") return <div role="status"><p className="font-medium">{c.check}</p><p className="mt-1 text-sm text-muted-foreground">{c.checkBody}</p></div>;
  return <p role="alert" className="text-sm text-destructive">{state === "LIMIT" ? c.limited : state === "INVALID" ? c.invalid : state === "INTAKE_PAUSED" ? c.intakePaused : c.unavailable}</p>;
}

export function ExternalSupportForms({ locale, base, requestKey, waiting, intakeOpen, copy: c }: {
  locale: string;
  base: string;
  requestKey?: string;
  waiting: boolean;
  intakeOpen: boolean;
  copy: ExternalSupportCopy;
}) {
  const [submitted, open, opening] = useActionState(submitExternalSupport.bind(null, locale), null, base);
  const [resent, resend, resending] = useActionState(resendExternalSupportLink, null, waiting ? `${base}?check=1` : base);
  const [requested, recover, recovering] = useActionState(requestExternalConversation, null, base);
  const [draft, setDraft] = useState({ email: "", subject: "", body: "" });
  const [access, setAccess] = useState({ email: "", reference: "" });
  const showOpening = intakeOpen && !waiting;
  const draftKey = submitted?.requestKey || requestKey;

  return (
    <>
      <section className={panel} aria-label={c.title}>
        {showOpening && (
          <form action={open}>
            <fieldset disabled={opening || resending} className="grid min-w-0 gap-4">
              <input type="hidden" name="requestKey" value={draftKey} />
              <div className="grid gap-2"><Label htmlFor="help-email">{c.email}</Label>
                <Input id="help-email" type="email" autoComplete="email" name="email" maxLength={191} required value={draft.email} onChange={(e) => setDraft({ ...draft, email: e.target.value })} className="min-h-11" /></div>
              <div className="grid gap-2"><Label htmlFor="help-subject">{c.subject}</Label>
                <Input id="help-subject" name="subject" maxLength={160} required placeholder={c.subjectHint} value={draft.subject} onChange={(e) => setDraft({ ...draft, subject: e.target.value })} className="min-h-11" /></div>
              <div className="grid gap-2"><Label htmlFor="help-body">{c.message}</Label>
                <Textarea id="help-body" name="body" maxLength={5000} required placeholder={c.messageHint} rows={5} value={draft.body} onChange={(e) => setDraft({ ...draft, body: e.target.value })} /></div>
              <Button type="submit" className={primary}>{opening ? c.pending : c.continue}</Button>
            </fieldset>
          </form>
        )}
        <Result state={intakeOpen ? (resent ?? submitted?.state ?? (waiting ? "WAITING" : null)) : "INTAKE_PAUSED"} c={c} />
        {intakeOpen && draftKey && (waiting || submitted?.state === "UNAVAILABLE") && (
          <form action={resend}>
            <input type="hidden" name="requestKey" value={draftKey} />
            <Button type="submit" variant="outline" className="min-h-11" disabled={resending || opening}>{resending ? c.pending : c.resend}</Button>
          </form>
        )}
        <SupportFallback copy={c} />
      </section>
      <section className={panel}>
        <div><h2 className="font-semibold">{c.recover}</h2><p className="mt-1 text-sm text-muted-foreground">{c.recoverIntro}</p></div>
        <form action={recover}>
          <fieldset disabled={recovering} className="grid min-w-0 gap-4">
            <div className="grid gap-2"><Label htmlFor="recover-email">{c.email}</Label>
              <Input id="recover-email" type="email" autoComplete="email" name="email" maxLength={191} required value={access.email} onChange={(e) => setAccess({ ...access, email: e.target.value })} className="min-h-11" /></div>
            <div className="grid gap-2"><Label htmlFor="recover-ref">{c.reference}</Label>
              <Input id="recover-ref" name="reference" required placeholder="SA-…" maxLength={11} value={access.reference} onChange={(e) => setAccess({ ...access, reference: e.target.value })} className="min-h-11" /></div>
            <Button type="submit" variant="outline" className="min-h-11 w-fit">{recovering ? c.pending : c.resend}</Button>
          </fieldset>
        </form>
        <Result state={requested} c={c} />
      </section>
    </>
  );
}

export function ConfirmExternalSupport({ token, verified, base, copy: c }: { token: string; verified: boolean; base: string; copy: ExternalSupportCopy }) {
  const [state, confirm, pending] = useActionState<string | null>(confirmSupportEmail.bind(null, token), null);
  return (
    <section className={panel}>
      <h1 className="text-xl font-semibold">{verified ? c.access : c.confirm}</h1>
      <p className="text-sm text-muted-foreground">{verified ? c.accessBody : c.confirmBody}</p>
      {state && <p role="alert" className="text-sm text-destructive">{state === "EXPIRED" ? c.expired : state === "INTAKE_PAUSED" ? c.intakePaused : c.unavailable}</p>}
      {state !== "EXPIRED" && state !== "INTAKE_PAUSED" && <form action={confirm}><Button type="submit" className={primary} disabled={pending}>{pending ? c.pending : verified ? c.access : c.confirmButton}</Button></form>}
      <Link href={base} className="w-fit text-sm text-brand underline">{c.back}</Link>
      <SupportFallback copy={c} />
    </section>
  );
}

export function ReplyExternalSupport({ ticketId, base, copy: c, button }: { ticketId: string; base: string; copy: ExternalSupportCopy; button: string }) {
  const router = useRouter();
  const [result, setResult] = useState("");
  const [pending, setPending] = useState(false);
  const locked = useRef(false);
  const attempt = useRef<{ key: string; body: string } | null>(null);
  const textarea = useRef<HTMLTextAreaElement>(null);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (locked.current) return;
    const body = textarea.current?.value.trim();
    if (!body) { setResult("INVALID"); return; }
    const requestKey = attempt.current?.body === body ? attempt.current.key : crypto.randomUUID();
    attempt.current = { key: requestKey, body };
    locked.current = true;
    setPending(true);
    setResult("");
    try {
      const sent = await replyExternalSupport(ticketId, { requestKey, body });
      setResult(sent);
      if (sent === "SENT") {
        attempt.current = null;
        if (textarea.current) textarea.current.value = "";
        router.refresh();
      }
    } catch {
      setResult("UNAVAILABLE");
    } finally {
      setPending(false);
      locked.current = false;
    }
  }

  return (
    <form onSubmit={submit} className="grid gap-3">
      <div className="grid gap-2">
        <Label htmlFor="external-reply">{c.message}</Label>
        <Textarea id="external-reply" ref={textarea} maxLength={5000} rows={4} required disabled={pending} />
      </div>
      <Button type="submit" className={primary} disabled={pending}>{pending ? c.pending : button}</Button>
      <p role="status" className="text-sm text-success empty:sr-only">{result === "SENT" ? c.sent : ""}</p>
      {result && result !== "SENT" && (
        <p role="alert" className="text-sm text-destructive">{result === "INVALID" ? c.invalid : result === "EXPIRED"
          ? <Link href={base} className="underline">{c.session}</Link>
          : result === "RESOLVED" ? c.resolved : c.unavailable}</p>
      )}
    </form>
  );
}

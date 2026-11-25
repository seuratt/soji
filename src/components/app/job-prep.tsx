"use client";

import Link from "next/link";
import { useCallback, useEffect, useState, useTransition } from "react";
import { toast } from "sonner";
import { Copy, Lock, Loader2, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";
import { jobPrepState, prepareForJob } from "@/app/actions/app-job-prep";
import type { JOBPREP_COPY } from "@/lib/app/copy-jobprep";

type C = (typeof JOBPREP_COPY)["en"];
type State = NonNullable<Awaited<ReturnType<typeof jobPrepState>>>;

/** Loads and keeps the preparation state of one role; polls every 4 s while it is being prepared. */
export function useJobPrep(jobRef: string | null) {
  const [state, setState] = useState<{ ref: string; data: State | null } | null>(null);
  const load = useCallback(async () => {
    if (!jobRef) return;
    const data = await jobPrepState(jobRef).catch(() => null);
    setState({ ref: jobRef, data });
  }, [jobRef]);
  const current = state?.ref === jobRef ? state.data : undefined;
  const running = current?.prep?.status === "QUEUED" || current?.prep?.status === "RUNNING";
  useEffect(() => {
    if (!jobRef) return;
    let alive = true;
    jobPrepState(jobRef)
      .catch(() => null)
      .then((data) => alive && setState({ ref: jobRef, data }));
    return () => {
      alive = false;
    };
  }, [jobRef]);
  useEffect(() => {
    if (!running) return;
    const t = setInterval(load, 4000);
    return () => clearInterval(t);
  }, [running, load]);
  return { state: current, reload: load };
}

/** Primary action in the job panel footer: prepare, the allowance under it, or the locked preview on the free plan. */
export function JobPrepAction({ c, jobRef, state, eligible, billingHref, onRequested }: { c: C; jobRef: string; state: State | undefined; eligible: "ok" | "check" | "no" | null; billingHref: string; onRequested: () => void }) {
  const [open, setOpen] = useState(false);
  if (!state || !state.enabled) return null;
  if (state.prep && state.prep.status !== "FAILED") return null; // already asked: the "Your preparation" tab shows it
  if (!state.paid) {
    return (
      <div className="col-span-2 grid gap-1 rounded-lg border border-dashed p-3 sm:w-full">
        <p className="flex items-center gap-1.5 text-sm font-medium">
          <Lock className="size-3.5" aria-hidden /> {c.locked.title}
        </p>
        <p className="text-xs text-muted-foreground">{c.locked.body}</p>
        <Button asChild size="sm" variant="outline" className="mt-1 justify-self-start">
          <Link href={billingHref}>{c.locked.cta}</Link>
        </Button>
      </div>
    );
  }
  const { left, limit, trial } = state.usage;
  const blocked = eligible === "no" || left <= 0;
  const hint = eligible === "no" ? c.notEligible : left <= 0 ? (trial ? c.noneTrial : c.none).replace("{limit}", String(limit)) : (trial ? c.leftTrial : c.left).replace("{n}", String(left)).replace("{limit}", String(limit));
  return (
    <div className="col-span-2 grid gap-1 sm:w-full">
      <Button disabled={blocked} onClick={() => setOpen(true)} className="h-auto min-h-9 bg-brand-button py-2 whitespace-normal text-white hover:bg-brand-button/90">
        <Sparkles /> {c.cta}
      </Button>
      <p className="text-center text-xs text-muted-foreground tabular-nums sm:text-left">{hint}</p>
      <PrepDialog c={c} jobRef={jobRef} open={open} onOpenChange={setOpen} state={state} onDone={onRequested} />
    </div>
  );
}

function PrepDialog({ c, jobRef, open, onOpenChange, state, onDone }: { c: C; jobRef: string; open: boolean; onOpenChange: (o: boolean) => void; state: State; onDone: () => void }) {
  const [version, setVersion] = useState("");
  const [note, setNote] = useState("");
  const [consent, setConsent] = useState(false);
  const [pending, start] = useTransition();
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{c.dialog.title}</DialogTitle>
          <DialogDescription>{c.dialog.body}</DialogDescription>
        </DialogHeader>
        <div className="grid gap-4">
          <div className="grid gap-1.5">
            <Label htmlFor="prep-cv">{c.dialog.cv}</Label>
            <select id="prep-cv" value={version} onChange={(e) => setVersion(e.target.value)} className="h-10 w-full rounded-lg border bg-card px-3 text-base md:text-sm">
              {state.versions.length === 0 && <option value="">{c.dialog.cvBase}</option>}
              {state.versions.map((v) => (
                <option key={v.id} value={v.id}>
                  {v.label}
                </option>
              ))}
            </select>
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="prep-note">{c.dialog.note}</Label>
            <Textarea id="prep-note" maxLength={300} value={note} onChange={(e) => setNote(e.target.value)} placeholder={c.dialog.notePlaceholder} rows={3} />
          </div>
          <label className="flex items-start gap-2 text-sm text-muted-foreground">
            <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} className="mt-0.5 size-4 accent-[var(--color-brand)]" />
            {c.dialog.consent}
          </label>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            {c.dialog.cancel}
          </Button>
          <Button
            disabled={!consent || pending}
            className="bg-brand-button text-white hover:bg-brand-button/90"
            onClick={() =>
              start(async () => {
                const r = await prepareForJob({ jobRef, versionId: version || state.versions[0]?.id || null, note, consent });
                if (r.ok) {
                  onOpenChange(false);
                  onDone();
                } else toast.error(c.errors[r.error]);
              })
            }
          >
            {pending ? <Loader2 className="animate-spin" /> : <Sparkles />} {c.dialog.submit}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/** "Your preparation" tab: being prepared, failed, or the CV and the message with copy, PDF/Word and edit. */
export function JobPrepResult({ c, state, cvBase, onApplied, canApplied }: { c: C; state: State; cvBase: string; onApplied: () => void; canApplied: boolean }) {
  const [tab, setTab] = useState<"cv" | "message">("message");
  const prep = state.prep;
  if (!prep) return null;
  if (prep.status === "QUEUED" || prep.status === "RUNNING") {
    return (
      <div className="grid place-items-center gap-2 rounded-xl border bg-card p-6 text-center" role="status" aria-live="polite">
        <Loader2 className="size-5 animate-spin text-brand motion-reduce:animate-none" aria-hidden />
        <p className="font-medium">{c.queued}</p>
        <p className="text-sm text-muted-foreground">{c.queuedBody}</p>
      </div>
    );
  }
  if (prep.status === "FAILED") {
    return (
      <p className="rounded-xl border bg-card p-4 text-sm" role="status">
        {c.failed}
      </p>
    );
  }
  const text = tab === "cv" ? (prep.cvText ?? "") : (prep.message ?? "");
  return (
    <div className="grid gap-4">
      <div className="flex gap-0.5 rounded-lg bg-muted p-[3px]" role="tablist">
        {(["message", "cv"] as const).map((t) => (
          <button key={t} type="button" role="tab" aria-selected={tab === t} onClick={() => setTab(t)} className={cn("min-h-9 flex-1 rounded-md px-3 text-sm text-muted-foreground", tab === t && "bg-card text-foreground shadow-xs")}>
            {t === "cv" ? c.cvTab : c.messageTab}
          </button>
        ))}
      </div>
      <pre className="max-h-96 overflow-y-auto rounded-xl border bg-card p-4 font-sans text-sm leading-relaxed whitespace-pre-wrap">{text}</pre>
      <div className="flex flex-wrap gap-2">
        <Button
          size="sm"
          variant="outline"
          onClick={() =>
            navigator.clipboard
              .writeText(text)
              .then(() => toast.success(c.copied))
              .catch(() => undefined)
          }
        >
          <Copy /> {c.copy}
        </Button>
        {tab === "cv" && prep.versionId && (
          <>
            <Button size="sm" variant="outline" asChild>
              <a href={`${cvBase}/${prep.versionId}/export?format=pdf`}>{c.pdf}</a>
            </Button>
            <Button size="sm" variant="outline" asChild>
              <a href={`${cvBase}/${prep.versionId}/export?format=docx`}>{c.word}</a>
            </Button>
            <Button size="sm" variant="ghost" asChild>
              <Link href={cvBase}>{c.edit}</Link>
            </Button>
          </>
        )}
        {canApplied && (
          <Button size="sm" variant="outline" onClick={onApplied}>
            {c.markApplied}
          </Button>
        )}
      </div>
      {prep.notes.length > 0 && (
        <section className="grid gap-1.5">
          <h4 className="text-sm font-semibold">{c.tips}</h4>
          <ul className="grid list-disc gap-1 pl-5 text-sm text-muted-foreground">
            {prep.notes.map((n) => (
              <li key={n}>{n}</li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}

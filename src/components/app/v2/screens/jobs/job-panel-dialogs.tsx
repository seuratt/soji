"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Sparkles } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/app/v2/ui/dialog";
import { Button } from "@/components/app/v2/ui/button";
import { Field, Input } from "@/components/app/v2/ui/field";
import { Select } from "@/components/app/v2/ui/select";
import { Checkbox } from "@/components/app/v2/ui/checkbox";
import { toast } from "@/components/app/v2/ui/toast";
import { prepareForJob } from "@/app/actions/app-job-prep";
import { startTrial } from "@/app/actions/app-billing";
import type { JOBPREP_COPY } from "@/lib/app/copy-jobprep";
import type { JOBS_COPY } from "@/lib/app/copy-jobs";
import type { JobPrepState } from "./use-job-prep";

type PrepC = (typeof JOBPREP_COPY)["en"];

/**
 * "Preparar para esta vaga" (APP-517, the same request as v1's PrepDialog, in the v2 library): which CV to start from,
 * an optional note and the consent for the AI provider. The request goes to the existing `prepareForJob` action.
 */
export function PrepDialog({
  open,
  onOpenChange,
  c,
  jobRef,
  versions,
  onDone,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  c: PrepC;
  jobRef: string;
  versions: JobPrepState["versions"];
  onDone: () => void;
}) {
  const [version, setVersion] = React.useState(versions[0]?.id ?? "");
  const [note, setNote] = React.useState("");
  const [consent, setConsent] = React.useState(false);
  const [pending, start] = React.useTransition();
  const options = versions.length ? versions.map((v) => ({ value: v.id, label: v.label })) : [{ value: "", label: c.dialog.cvBase }];
  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!consent) return;
    start(async () => {
      const r = await prepareForJob({ jobRef, versionId: version || null, note, consent });
      if (r.ok) {
        onOpenChange(false);
        onDone();
      } else toast.error(c.errors[r.error]);
    });
  };
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{c.dialog.title}</DialogTitle>
          <DialogDescription>{c.dialog.body}</DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} className="flex flex-col gap-4">
          <Field label={c.dialog.cv}>
            {versions.length ? (
              <Select value={version} onValueChange={setVersion} options={options} />
            ) : (
              <Input value={c.dialog.cvBase} readOnly />
            )}
          </Field>
          <Field label={c.dialog.note}>
            <Input maxLength={300} value={note} onChange={(e) => setNote(e.target.value)} placeholder={c.dialog.notePlaceholder} />
          </Field>
          <Checkbox label={<span className="v2-meta">{c.dialog.consent}</span>} checked={consent} onCheckedChange={(v) => setConsent(v === true)} />
          <DialogFooter>
            <Button type="button" variant="secondary" onClick={() => onOpenChange(false)}>
              {c.dialog.cancel}
            </Button>
            <Button type="submit" loading={pending} disabledReason={consent ? undefined : c.dialog.consentNeeded} reasonPlacement="tooltip">
              <Sparkles aria-hidden /> {c.dialog.submit}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

/**
 * "7 dias de Pro, grátis" (APP-517, prototype `trial()`): the free plan's primary opens this; it starts the free week with
 * the existing `startTrial` action (no card) and reloads the page, which then shows the panel as Pro.
 */
export function TrialDialog({
  open,
  onOpenChange,
  t,
  errors,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  t: (typeof JOBS_COPY)["en"]["v2"]["panel"]["trial"];
  /** The plan page's messages for `startTrial` errors (BILLING_COPY.errors). */
  errors: Record<string, string>;
}) {
  const router = useRouter();
  const [pending, start] = React.useTransition();
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader hideClose>
          <span className="mx-auto mb-3 grid size-12 place-items-center rounded-full bg-v2-brand-soft text-v2-brand-text" aria-hidden>
            <Sparkles className="size-5" />
          </span>
          <DialogTitle className="text-center">{t.title}</DialogTitle>
          <DialogDescription className="text-center">{t.body}</DialogDescription>
        </DialogHeader>
        <div className="flex flex-col gap-2">
          <Button
            size="lg"
            block
            data-v2-autofocus
            loading={pending}
            onClick={() =>
              start(async () => {
                const r = await startTrial();
                if (r.ok) {
                  toast.success(t.started);
                  onOpenChange(false);
                  router.refresh();
                } else {
                  toast.error(errors[r.error] ?? errors.signed_out);
                  router.refresh();
                }
              })
            }
          >
            {t.cta}
          </Button>
          <Button variant="ghost" block onClick={() => onOpenChange(false)}>
            {t.later}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Ban, CheckCircle2, Coins, Globe2 } from "lucide-react";
import { PageHeader } from "@/components/app/v2/ui/page-header";
import { Section } from "@/components/app/v2/ui/section";
import { Panel } from "@/components/app/v2/ui/panel";
import { Chip } from "@/components/app/v2/ui/chip";
import { Button } from "@/components/app/v2/ui/button";
import { Checkbox } from "@/components/app/v2/ui/checkbox";
import { Field, Input } from "@/components/app/v2/ui/field";
import { Select } from "@/components/app/v2/ui/select";
import { toast } from "@/components/app/v2/ui/toast";
import { saveMatchFeedback } from "@/app/actions/app-match-feedback";
import type { PagesCV2Copy } from "@/lib/app/copy-pages-c-v2";

type V = PagesCV2Copy["feedback"];
type Reason = "applied" | "country" | "rate" | "area";
type Issue = "residence" | "permit" | "signup" | "payout";

export type FeedbackCopy = {
  intro: string;
  reasons: Record<Reason, string>;
  track: string;
  sent: string;
  issues: Record<Issue, string>;
  rateLine: string;
  wrongRate: string;
  minimum: string;
  currency: string;
  persist: string;
  submit: string;
  saved: string;
};

const ICON: Record<Reason, React.ReactNode> = { applied: <CheckCircle2 />, country: <Globe2 />, rate: <Coins />, area: <Ban /> };
const NONE = "__none__";

/** Pure: the field errors of one reason's form, the same rules as `saveMatchFeedback`. Tested. */
export function feedbackErrors(reason: Reason, o: { confirm: boolean; persist: boolean; minimum: string; currency: string }, v: V): Partial<Record<"confirm" | "minimum" | "currency", string>> {
  const out: Partial<Record<"confirm" | "minimum" | "currency", string>> = {};
  if (reason === "applied" && !o.confirm) out.confirm = v.confirmNeeded;
  if (reason === "rate" && o.persist) {
    const n = Number(o.minimum.trim());
    if (!/^\d+$/.test(o.minimum.trim()) || n < 1 || n > 100000) out.minimum = v.minimumInvalid;
    if (!/^[A-Z]{3}$/.test(o.currency.trim().toUpperCase())) out.currency = v.currencyInvalid;
  }
  return out;
}

/**
 * Feedback on one weekly suggestion v2 (APP-532 C): the same four reasons and server action (`saveMatchFeedback`) as v1,
 * with library controls. Plans that can only view it read a note instead of disabled buttons.
 */
export function MatchFeedbackScreen({
  t,
  v,
  matchId,
  jobRef,
  title,
  canEdit,
  previous,
  apps,
  area,
  back,
}: {
  t: FeedbackCopy;
  v: V;
  matchId: string;
  jobRef: string;
  title: string;
  canEdit: boolean;
  previous: { reason: Reason; issue: string | null; minRate: number | null; currency: string | null; excludedArea: boolean } | null;
  apps: { id: string; title: string }[];
  area: string | null;
  back: { href: string; label: string };
}) {
  return (
    <>
      <PageHeader title={title} description={t.intro} back={back} />
      {previous && (
        <p role="status" className="v2-fb-saved">
          <Chip tone="ok" size="sm">
            {t.saved}
          </Chip>
          <span className="v2-meta">{t.reasons[previous.reason]}</span>
        </p>
      )}
      {!canEdit && <p className="v2-meta">{v.readOnly}</p>}
      {(Object.keys(t.reasons) as Reason[]).map((reason) => (
        <Section key={reason} title={<span className="v2-fb-title">{ICON[reason]}{t.reasons[reason]}</span>}>
          <ReasonForm reason={reason} t={t} v={v} matchId={matchId} jobRef={jobRef} canEdit={canEdit} previous={previous} apps={apps} area={area} />
        </Section>
      ))}
    </>
  );
}

function ReasonForm({
  reason,
  t,
  v,
  matchId,
  jobRef,
  canEdit,
  previous,
  apps,
  area,
}: {
  reason: Reason;
  t: FeedbackCopy;
  v: V;
  matchId: string;
  jobRef: string;
  canEdit: boolean;
  previous: { reason: Reason; issue: string | null; minRate: number | null; currency: string | null; excludedArea: boolean } | null;
  apps: { id: string; title: string }[];
  area: string | null;
}) {
  const router = useRouter();
  const [app, setApp] = React.useState(NONE);
  const [confirm, setConfirm] = React.useState(false);
  const [issue, setIssue] = React.useState<string>(previous?.issue && reason === "country" ? previous.issue : "residence");
  const [wrong, setWrong] = React.useState(previous?.issue === "rate");
  const [persist, setPersist] = React.useState(reason === "area" ? !!previous?.excludedArea : !!previous?.minRate);
  const [minimum, setMinimum] = React.useState(previous?.minRate ? String(previous.minRate) : "");
  const [currency, setCurrency] = React.useState(previous?.currency ?? "EUR");
  const [busy, setBusy] = React.useState(false);
  const [shown, setShown] = React.useState(false);
  const errs = feedbackErrors(reason, { confirm, persist, minimum, currency }, v);
  const id = (s: string) => `fb-${reason}-${s}`;

  return (
    <Panel>
      <form
        className="v2-form-stack"
        onSubmit={async (e) => {
          e.preventDefault();
          if (busy || !canEdit) return;
          if (Object.keys(errs).length) {
            setShown(true);
            return;
          }
          const fd = new FormData();
          fd.set("reason", reason);
          if (reason === "applied") {
            if (app !== NONE) fd.set("application", app);
            if (confirm) fd.set("confirm", "on");
          }
          if (reason === "country") fd.set("issue", issue);
          if (reason === "rate") {
            if (wrong) fd.set("error", "on");
            if (persist) {
              fd.set("persist", "on");
              fd.set("minimum", minimum.trim());
              fd.set("currency", currency.trim().toUpperCase());
            }
          }
          if (reason === "area" && persist) fd.set("persist", "on");
          setBusy(true);
          try {
            await saveMatchFeedback(matchId, jobRef, fd);
            toast.success(v.saved);
            setShown(false);
            router.refresh();
          } catch {
            toast.error(v.error);
          } finally {
            setBusy(false);
          }
        }}
      >
        {reason === "applied" && (
          <>
            <Field label={t.track} id={id("app")}>
              <Select options={[{ value: NONE, label: v.none }, ...apps.map((a) => ({ value: a.id, label: a.title }))]} value={app} onValueChange={setApp} disabled={!canEdit} />
            </Field>
            <div>
              <Checkbox id={id("confirm")} label={t.sent} checked={confirm} onCheckedChange={(x) => setConfirm(x === true)} disabled={!canEdit} aria-invalid={shown && !!errs.confirm} aria-describedby={shown && errs.confirm ? id("confirm-err") : undefined} />
              {shown && errs.confirm && (
                <p id={id("confirm-err")} className="v2-field-error">
                  {errs.confirm}
                </p>
              )}
            </div>
          </>
        )}
        {reason === "country" && (
          <Field label={v.issue} id={id("issue")}>
            <Select options={(Object.keys(t.issues) as Issue[]).map((k) => ({ value: k, label: t.issues[k] }))} value={issue} onValueChange={setIssue} disabled={!canEdit} />
          </Field>
        )}
        {reason === "rate" && (
          <>
            <p className="v2-meta num">{t.rateLine}</p>
            <Checkbox id={id("wrong")} label={t.wrongRate} checked={wrong} onCheckedChange={(x) => setWrong(x === true)} disabled={!canEdit} />
            <Checkbox id={id("persist")} label={t.persist} checked={persist} onCheckedChange={(x) => setPersist(x === true)} disabled={!canEdit} />
            {persist && (
              <div className="v2-fb-rate">
                <Field label={t.minimum} id={id("min")} error={shown ? errs.minimum : undefined}>
                  <Input inputMode="numeric" value={minimum} onChange={(e) => setMinimum(e.target.value)} disabled={!canEdit} />
                </Field>
                <Field label={t.currency} id={id("cur")} error={shown ? errs.currency : undefined}>
                  <Input value={currency} maxLength={3} onChange={(e) => setCurrency(e.target.value.toUpperCase())} disabled={!canEdit} />
                </Field>
              </div>
            )}
          </>
        )}
        {reason === "area" && <Checkbox id={id("persist")} label={area ? `${t.persist} · ${area.replace(/-/g, " ")}` : t.persist} checked={persist} onCheckedChange={(x) => setPersist(x === true)} disabled={!canEdit} />}
        {canEdit && (
          <div className="v2-form-actions v2-form-actions--start">
            <Button type="submit" variant="secondary" loading={busy}>
              {t.submit}
            </Button>
          </div>
        )}
      </form>
    </Panel>
  );
}

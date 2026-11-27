"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Lock } from "lucide-react";
import { PageHeader } from "@/components/app/v2/ui/page-header";
import { Section } from "@/components/app/v2/ui/section";
import { Panel } from "@/components/app/v2/ui/panel";
import { List } from "@/components/app/v2/ui/list";
import { Row, RowIcon } from "@/components/app/v2/ui/row";
import { Chip, type ChipTone } from "@/components/app/v2/ui/chip";
import { Button } from "@/components/app/v2/ui/button";
import { Segmented } from "@/components/app/v2/ui/segmented";
import { Field, Input, Textarea } from "@/components/app/v2/ui/field";
import { Select } from "@/components/app/v2/ui/select";
import { toast } from "@/components/app/v2/ui/toast";
import { requestHumanReview } from "@/app/actions/app-plus";
import type { PLUS_COPY } from "@/lib/app/copy-plus";
import type { PagesCV2Copy } from "@/lib/app/copy-pages-c-v2";

type C = (typeof PLUS_COPY)["en"];
type V = PagesCV2Copy["review"];
type Kind = "CV" | "APPLICATION";
type ReviewRow = { id: string; kind: Kind; date: string; via: "PLUS" | "CREDIT"; status: "REQUESTED" | "IN_PROGRESS" | "DONE" | "CANCELLED"; response: string | null };

const TONE: Record<ReviewRow["status"], ChipTone> = { REQUESTED: "neutral", IN_PROGRESS: "brand", DONE: "ok", CANCELLED: "no" };

/** Pure: the field errors before sending, only for the fields the chosen type shows (same rules as `requestHumanReview`). Tested. */
export function reviewErrors(o: { kind: Kind; cv: string; hasCvs: boolean; url: string }, v: V): { cv?: string; url?: string } {
  const out: { cv?: string; url?: string } = {};
  if (o.kind === "CV" && (!o.hasCvs || !o.cv)) out.cv = v.cvNeeded;
  if (o.kind === "APPLICATION" && o.url.trim() && !/^https:\/\//.test(o.url.trim())) out.url = v.urlInvalid;
  return out;
}

/** Pure: what is sent for the chosen type (APP-532 C QA I1): a CV review never carries a job link. Tested. */
export function reviewPayload(o: { kind: Kind; cv: string; url: string; note: string }) {
  return { kind: o.kind, cvVersionId: o.cv || null, jobUrl: o.kind === "APPLICATION" ? o.url.trim() || null : null, note: o.note.trim() || null };
}

/**
 * Revisão humana v2 (APP-532 C): Pro+ monthly review or a one-off credit, same action and rules (`requestHumanReview`).
 * Without access: one row that explains it and links to the plan (no disabled CTA). The answer arrives in the list and
 * as a bell notification (admin/human-review-actions.ts).
 */
export function HumanReviewScreen({ c, v, can, cvs, rows, billingHref }: { c: C; v: V; can: boolean; cvs: { id: string; label: string }[]; rows: ReviewRow[]; billingHref: string }) {
  const r = c.review;
  return (
    <>
      <PageHeader title={r.title} description={v.intro} descriptionWrap />
      {can ? (
        <Section title={v.request}>
          <RequestForm c={c} v={v} cvs={cvs} />
        </Section>
      ) : (
        <List>
          <Row href={billingHref} leading={<RowIcon icon={<Lock />} />} title={v.unavailableTitle} meta={v.unavailableMeta} actionLabel={c.extras} chevron />
        </List>
      )}
      <Section title={r.mine}>
        {rows.length ? (
          <ul className="v2-hr-list">
            {rows.map((x) => (
              <li key={x.id} className="v2-hr-item">
                <p className="v2-hr-head">
                  <span className="v2-label">
                    {x.kind === "CV" ? r.cv : r.application} · <span className="num">{x.date}</span>
                  </span>
                  <Chip tone={TONE[x.status]} size="sm">
                    {r.status[x.status] ?? x.status}
                  </Chip>
                </p>
                <p className="v2-meta">{r.via[x.via]}</p>
                {x.response && (
                  <div className="v2-hr-response">
                    <p className="v2-label">{v.response}</p>
                    <p className="v2-prose v2-prose--pre">{x.response}</p>
                  </div>
                )}
              </li>
            ))}
          </ul>
        ) : (
          <p className="v2-meta">{r.none}</p>
        )}
      </Section>
    </>
  );
}

function RequestForm({ c, v, cvs }: { c: C; v: V; cvs: { id: string; label: string }[] }) {
  const router = useRouter();
  const r = c.review;
  const [kind, setKind] = React.useState<Kind>("CV");
  const [cv, setCv] = React.useState(cvs[0]?.id ?? "");
  const [url, setUrl] = React.useState("");
  const [note, setNote] = React.useState("");
  const [busy, setBusy] = React.useState(false);
  const [shown, setShown] = React.useState(false);
  const errs = reviewErrors({ kind, cv, hasCvs: cvs.length > 0, url }, v);
  const blocked = kind === "CV" && !!errs.cv;

  return (
    <Panel>
      <form
        className="v2-form-stack"
        onSubmit={async (e) => {
          e.preventDefault();
          if (busy) return;
          if (errs.cv || errs.url) {
            setShown(true);
            return;
          }
          setBusy(true);
          try {
            const res = await requestHumanReview(reviewPayload({ kind, cv, url, note }));
            if (res.ok) {
              toast.success(r.sent);
              setNote("");
              setUrl("");
              setShown(false);
              router.refresh();
            } else toast.error(c.errors[res.error as keyof C["errors"]] ?? c.errors.closed);
          } catch {
            toast.error(c.errors.closed);
          } finally {
            setBusy(false);
          }
        }}
      >
        <div className="v2-hr-kind">
          <p className="v2-label" id="hr-kind-label">
            {r.kind}
          </p>
          <Segmented<Kind>
            ariaLabel={r.kind}
            options={[
              { value: "CV", label: r.cv },
              { value: "APPLICATION", label: r.application },
            ]}
            value={kind}
            onChange={(k) => {
              setKind(k);
              setShown(false);
              if (k === "CV") setUrl("");
            }}
          />
        </div>
        {cvs.length > 0 ? (
          <Field label={r.version} id="hr-cv" error={shown ? errs.cv : undefined}>
            <Select options={cvs.map((x) => ({ value: x.id, label: x.label }))} value={cv} onValueChange={setCv} />
          </Field>
        ) : (
          kind === "CV" && <p className="v2-meta">{v.cvNeeded}</p>
        )}
        {kind === "APPLICATION" && (
          <Field label={r.jobUrl} id="hr-url" error={shown ? errs.url : undefined}>
            <Input type="url" inputMode="url" placeholder="https://" value={url} maxLength={500} onChange={(e) => setUrl(e.target.value)} />
          </Field>
        )}
        <Field label={r.note} id="hr-note">
          <Textarea rows={4} maxLength={2000} value={note} onChange={(e) => setNote(e.target.value)} />
        </Field>
        <div className="v2-form-actions v2-form-actions--start">
          <Button type="submit" loading={busy} disabledReason={blocked ? v.cvNeeded : undefined}>
            {r.send}
          </Button>
        </div>
      </form>
    </Panel>
  );
}

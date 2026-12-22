"use client";

import { ProViewBeacon } from "@/components/app/v2/screens/billing/pro-view-beacon";
import * as React from "react";
import { useShownConsent } from "@/components/app/v2/hooks/use-shown-consent";
import { Copy, Download, Loader2, ScrollText, Sparkles } from "lucide-react";
import { Button } from "@/components/app/v2/ui/button";
import { Checkbox } from "@/components/app/v2/ui/checkbox";
import { Field, Textarea } from "@/components/app/v2/ui/field";
import { AiChangeList, type AiChangeItem } from "@/components/app/v2/ui/ai-change-list";
import { GapCard, type GapValue } from "@/components/app/v2/ui/gap-card";
import { AiCostConfirm } from "@/components/app/v2/ui/ai-cost-confirm";
import { toast } from "@/components/app/v2/ui/toast";
import { confirmAiFlag, decideCvChange, prepareForJob, saveJobPrepGaps, saveJobPrepText } from "@/app/actions/app-job-prep";
import { buyPack, prepPackOffers } from "@/app/actions/app-plus";
import { useUpgrade } from "@/components/app/v2/trial/trial-dialog";
import { FlagNote, FlaggedText, NotVerifiedLine } from "@/components/app/v2/ui/flag-note";
import { splitFlagged, type FlagView } from "@/lib/app/ai/flags";
import { AI_UI_COPY, fillAi } from "@/lib/app/copy-ai-ui";
import type { AiChange } from "@/lib/app/ai/changes";
import type { ChangeReview } from "@/lib/app/ai/decisions";
import { redactedLine, type JOBPREP_COPY } from "@/lib/app/copy-jobprep";
import type { JobPrepState } from "./use-job-prep";

type UI = (typeof AI_UI_COPY)["en"];
type PrepCopy = (typeof JOBPREP_COPY)["en"];
type PrepRow = NonNullable<JobPrepState["prep"]>;
type Usage = JobPrepState["usage"];
type Letter = JobPrepState["letter"];
type ReviewLike = Pick<ChangeReview, "changes" | "declined" | "edited">;

/** AI change → card: the field's name, before/after, and the AI's reason or what kind of change it is (never invented). */
export function changeItems(r: ReviewLike, ui: UI, context: "job" | "cv" = "job"): AiChangeItem[] {
  const kind = context === "job" ? ui.changes.kind : ui.changes.kindCv;
  return r.changes.map((c: AiChange) => ({
    id: c.id,
    title: changeTitle(c, ui),
    before: c.before,
    after: c.after,
    why: c.why ?? kind[c.field],
    accepted: !r.declined.includes(c.id),
    edited: r.edited.includes(c.id),
  }));
}
const changeTitle = (c: AiChange, ui: UI) => (c.field === "bullets" ? fillAi(ui.changes.fields.bullets, { role: c.roleLabel ?? "" }) : ui.changes.fields[c.field]);

/** Labels for AiChangeList from the AI UI copy. */
export const changeLabels = (ui: UI) => ({ ...ui.changes, cancel: ui.changes.cancel });

/** Score line: before → after, or why there is none (FR/DE/IT, M4). */
export function ScoreLine({ ui, score, parentScore, noScore }: { ui: UI; score: number | null; parentScore: number | null; noScore: boolean }) {
  if (noScore) return <p className="v2-meta">{ui.changes.noScore}</p>;
  if (score === null || parentScore === null) return null;
  return <p className="v2-label num">{fillAi(ui.changes.score, { from: parentScore, to: score })}</p>;
}

/**
 * The per-change review with the server as the only source of truth (QA M3): the choice shows while it is saved, then the
 * server's answer is announced; on failure the card goes back and the error is announced. A CV in another language than
 * its source is decided as a whole (QA I1).
 */
export function useChangeReview<R extends ChangeReview>(initial: R | null, ui: UI, onSaved?: (r: ChangeReview) => void) {
  const [review, setReview] = React.useState<ChangeReview | null>(initial);
  const [busy, setBusy] = React.useState<string | null>(null);
  const [status, setStatus] = React.useState("");
  const decide = (id: string, accept: boolean) => {
    if (!review) return;
    const before = review;
    const all = review.changes.map((c) => c.id);
    setBusy(id);
    setReview({ ...review, declined: id === "*" ? (accept ? [] : all) : accept ? review.declined.filter((x) => x !== id) : [...review.declined, id] });
    void decideCvChange(review.versionId, id, accept)
      .catch(() => null)
      .then((r) => {
        setBusy(null);
        const field = id === "*" ? (accept ? ui.changes.acceptAll : ui.changes.declineAll) : changeTitle(before.changes.find((c) => c.id === id)!, ui);
        if (r) {
          setReview(r);
          onSaved?.(r);
          setStatus(id === "*" ? `${field}: ${ui.changes.saved}` : fillAi(ui.changes.said, { field, state: accept ? ui.changes.accepted : ui.changes.declined }));
        } else {
          setReview(before);
          setStatus(ui.changes.error);
          toast.error(ui.changes.error);
        }
      });
  };
  return { review, busy, status, decide };
}

/** The changes block (field-by-field, or whole for another language), with the score line. */
export function ChangesBlock({ ui, state, context, flags = [] }: { ui: UI; state: ReturnType<typeof useChangeReview>; context: "job" | "cv"; flags?: FlagView[] }) {
  const { review, busy, status, decide } = state;
  if (!review) return null;
  const items = changeItems(review, ui, context);
  const whole = review.mode === "whole";
  return (
    <section className="v2-ai-block" aria-label={ui.changes.title}>
      <h3 className="v2-heading">{ui.changes.title}</h3>
      <p className="v2-meta">{whole ? ui.changes.wholeLine : ui.changes.hint}</p>
      <ScoreLine ui={ui} score={review.score} parentScore={review.parentScore} noScore={review.noScore} />
      {whole && (
        <div className="flex flex-wrap items-center gap-2">
          <Button size="sm" variant={review.useSource ? "secondary" : "primary"} loading={busy === "*"} onClick={() => decide("*", true)}>
            {ui.changes.acceptAll}
          </Button>
          <Button size="sm" variant="secondary" loading={busy === "*"} onClick={() => decide("*", false)}>
            {ui.changes.declineAll}
          </Button>
          {review.useSource && <p className="v2-meta">{ui.changes.usingOriginal}</p>}
        </div>
      )}
      <AiChangeList
        items={items}
        labels={changeLabels(ui)}
        onDecide={decide}
        busy={busy}
        status={status}
        readOnly={whole}
        renderText={flags.length ? (t) => <FlaggedText parts={splitFlagged(t, flags)} label={ui.flags.mark} /> : undefined}
      />
    </section>
  );
}

/**
 * Consent inside a cost confirmation (QA I2): never sent for the person. Given already → nothing to tick; withdrawn or
 * never given → the same box as the dialog, and the action stays off until it is ticked.
 */
function ConsentBox({ consented, prepCopy, value, onChange }: { consented: boolean; prepCopy: PrepCopy; value: boolean; onChange: (v: boolean) => void }) {
  if (consented) return null;
  return <Checkbox label={<span className="v2-meta">{prepCopy.dialog.consent}</span>} checked={value} onCheckedChange={(v) => onChange(v === true)} />;
}

/**
 * Review of a job-tailored CV (APP-557, A2 + A3): the change list (the original CV never changes), the checker score
 * before → after, the gaps with "Sim, onde usei" / "Não", and "Gerar de novo com isto" with its cost said first.
 */
export function PrepCvReview({
  prep,
  ui,
  cost,
  usage,
  paused,
  jobRef,
  consented,
  consentVersion,
  onConsentStale,
  prepCopy,
  onRegenerated,
  onReview,
  flags,
}: {
  prep: PrepRow;
  ui: UI;
  cost: string;
  usage: Usage | null;
  paused: boolean;
  jobRef: string;
  consented: boolean;
  /** R4-M1 · the version of the consent text shown (sent back when ticked); a refused one reloads the state. */
  consentVersion: string | null;
  onConsentStale?: () => void;
  prepCopy: PrepCopy;
  onRegenerated: () => void;
  /** The current review (the dialog applies with the original CV after "Recusar tudo" in another language). */
  onReview?: (r: ChangeReview) => void;
  /** APP-557 · names to confirm (marked in the reasons; confirmed in the Message tab). */
  flags?: FlagView[];
}) {
  const errors = prepCopy.errors;
  const state = useChangeReview(prep.review, ui, onReview);
  const [answers, setAnswers] = React.useState<Record<string, GapValue>>(() => Object.fromEntries(prep.gapAnswers.map((a) => [a.requirement, { has: a.has, where: a.where }])));
  // QA M1: an answer with contact data is refused on its own; its card shows the error and it never counts as confirmed.
  const [gapErrors, setGapErrors] = React.useState<Record<string, string>>({});
  const commit = (next: Record<string, GapValue>, changed: string) =>
    void saveJobPrepGaps(prep.id, Object.entries(next).filter(([, v]) => v.has !== null).map(([requirement, v]) => ({ requirement, has: v.has === true, where: v.where })))
      .then((r) => {
        if (!r.ok) return void toast.error(ui.changes.error);
        setGapErrors((e) => {
          const n = { ...e };
          delete n[changed];
          for (const [req, why] of Object.entries(r.errors)) n[req] = why === "injection" ? ui.gaps.injection : errors.contact_in_text;
          return n;
        });
        if (!r.errors[changed]) toast.success(ui.gaps.saved);
      })
      .catch(() => undefined);
  const kindOfGap = new Map(prep.gaps.map((g) => [g.requirement, g.kind]));
  const confirmed = Object.entries(answers).filter(([req, v]) => {
    const k = kindOfGap.get(req);
    return v.has === true && (k === "yesno" || k === "availability" || v.where.trim()) && !gapErrors[req];
  }).length;
  const [asking, setAsking] = React.useState(false);
  // The first run after answering the gaps is free (the server decides the same way: only a preparation that is not itself a regeneration).
  const freeRegen = prep.confirmed.length === 0;
  const shownConsent = useShownConsent(consentVersion);
  const consent = shownConsent.checked;
  const setConsent = shownConsent.set;
  const [pending, start] = React.useTransition();
  const regenRef = React.useRef<HTMLButtonElement>(null);
  const regenerate = () =>
    start(async () => {
      const r = await prepareForJob({ jobRef, consentVersion: shownConsent.version, regenerateFrom: prep.id }).catch(() => null);
      // v3 dock and rings: look at the AI queue now, not at the next poll.
      if (r && "ok" in r && r.ok) window.dispatchEvent(new Event("soji:ai-started"));
      if (r?.ok) onRegenerated();
      else {
        if (r && !r.ok && r.error === "consent") onConsentStale?.();
        toast.error(r ? errors[r.error] : ui.changes.error);
      }
    });

  return (
    <div className="v2-ai-block">
      {prep.confirmed.length > 0 && <p className="v2-meta">{fillAi(ui.gaps.used, { list: prep.confirmed.map((c) => c.requirement).join(", ") })}</p>}
      <ChangesBlock ui={ui} state={state} context="job" flags={flags} />
      {prep.gaps.length > 0 && (
        <section className="v2-ai-block" aria-label={ui.gaps.title}>
          <h3 className="v2-heading">{ui.gaps.title}</h3>
          <p className="v2-meta">{ui.gaps.hint}</p>
          {prep.gaps.map((g) => (
            <GapCard
              key={g.requirement}
              question={g.question || fillAi(ui.gaps.ask, { req: g.requirement })}
              why={g.why}
              kind={g.kind}
              kindLabels={ui.gaps.kinds}
              value={answers[g.requirement] ?? { has: null, where: "" }}
              labels={ui.gaps}
              error={gapErrors[g.requirement]}
              onChange={(v) => setAnswers((a) => ({ ...a, [g.requirement]: v }))}
              onCommit={(v) => {
                const next = { ...answers, [g.requirement]: v };
                setAnswers(next);
                commit(next, g.requirement);
              }}
            />
          ))}
          {!paused && !freeRegen && (usage?.left ?? 0) <= 0 ? (
            <NoCredits ui={ui} showPro={usage?.trial ?? true} />
          ) : asking ? (
            <AiCostConfirm
              title={freeRegen ? ui.gaps.free.button : ui.gaps.regen}
              body={
                <span className="flex flex-col gap-2">
                  <span>{freeRegen ? ui.gaps.free.body : ui.gaps.regenBody}</span>
                  <ConsentBox consented={consented} prepCopy={prepCopy} value={consent} onChange={setConsent} />
                </span>
              }
              cost={freeRegen ? ui.gaps.free.cost : cost}
              confirmLabel={freeRegen ? ui.gaps.free.ok : ui.gaps.regenOk}
              cancelLabel={ui.confirm.cancel}
              loading={pending}
              disabledReason={paused ? ui.cost.paused : !freeRegen && (usage?.left ?? 0) <= 0 ? ui.cost.none : consented || consent ? undefined : ui.confirm.consentNeeded}
              onConfirm={regenerate}
              onCancel={() => {
                setAsking(false);
                requestAnimationFrame(() => regenRef.current?.focus());
              }}
            />
          ) : (
            <Button ref={regenRef} variant="secondary" className="self-start" disabledReason={confirmed ? undefined : ui.gaps.regenNone} onClick={() => setAsking(true)}>
              <Sparkles aria-hidden /> {freeRegen ? ui.gaps.free.button : ui.gaps.regen}
            </Button>
          )}
        </section>
      )}
    </div>
  );
}

/**
 * No preparations left this week (funnel audit 2026-12-11): instead of a dead button, the ways to go on now: a pack of
 * preparations (when on sale) and SOJI Pro (the free week, or the plan page). Credits from a pack count at once.
 */
function NoCredits({ ui, showPro }: { ui: UI; /** On the free week (or unknown): SOJI Pro is a way forward. On a paid plan only the packs are. */ showPro: boolean }) {
  const c = ui.gaps.noCredits;
  const upgrade = useUpgrade();
  const [offers, setOffers] = React.useState<{ id: "prep3" | "prep10"; qty: number; price: string }[]>([]);
  const [busy, setBusy] = React.useState<string | null>(null);
  React.useEffect(() => {
    let alive = true;
    void prepPackOffers()
      .then((r) => alive && setOffers(r.offers))
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, []);
  const buy = (id: string) => {
    setBusy(id);
    void buyPack(id)
      .then((r) => {
        if (r.ok && r.url) return void window.location.assign(r.url);
        setBusy(null);
        if (!r.ok && r.error === "not_paid") return upgrade.gate();
        toast.error(c.error);
      })
      .catch(() => {
        setBusy(null);
        toast.error(c.error);
      });
  };
  return (
    <div className="v2-ai-cost" role="group" aria-label={c.title}>
      <ProViewBeacon name="credits-view" />
      <p className="v2-label inline-flex items-center gap-1.5">
        <Sparkles className="size-4 shrink-0 text-v2-brand" aria-hidden /> {c.title}
      </p>
      <p className="v2-body">{c.body}</p>
      <div className="flex flex-wrap gap-2">
        {offers.map((o) => (
          <Button key={o.id} variant="secondary" size="sm" loading={busy === o.id} onClick={() => buy(o.id)}>
            {fillAi(c.buy, { qty: String(o.qty), price: o.price })}
          </Button>
        ))}
        {showPro && (
          <Button size="sm" onClick={() => upgrade.gate()}>
            {upgrade.trialAvailable ? c.trial : c.pro}
          </Button>
        )}
      </div>
    </div>
  );
}

/** The short message (or the letter), editable; saved on blur, copied as edited. */
export function MessageEditor({ prepId, value, onChange, ui, label, max, id }: { prepId: string; value: string; onChange: (v: string) => void; ui: UI; label: string; max: number; id?: string }) {
  const saved = React.useRef(value);
  return (
    <Field label={label} hint={ui.message.hint} id={id}>
      <Textarea
        rows={8}
        maxLength={max}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onBlur={() => {
          if (value.trim() === saved.current.trim() || !value.trim()) return;
          saved.current = value;
          void saveJobPrepText(prepId, value)
            .then((r) => r.ok && toast.success(ui.message.saved))
            .catch(() => undefined);
        }}
      />
    </Field>
  );
}

/**
 * "Fazer carta de apresentação completa" (APP-557, A4): the cost (and, without consent, the consent box) first, then the real
 * queue states; failed → "Não contou para o teu limite" + retry; ready → the letter, editable, with Copy, PDF and Word
 * (same renderers as the CV, Lead decision 4). The person's CV is not changed.
 */
export function LetterBlock({
  jobRef,
  versionId,
  language,
  letter,
  ui,
  cost,
  usable,
  consented,
  consentVersion,
  onConsentStale,
  prepCopy,
  letterBase,
  onRequested,
  flagState,
}: {
  jobRef: string;
  versionId: string | null;
  language: string | null;
  letter: Letter;
  ui: UI;
  cost: string;
  usable: boolean;
  consented: boolean;
  /** R4-M1 · as in PrepCvReview. */
  consentVersion: string | null;
  onConsentStale?: () => void;
  prepCopy: PrepCopy;
  /** `/app/cv/letter` (downloads: `${letterBase}/${id}?format=pdf`). */
  letterBase: string;
  onRequested: () => void;
  /** APP-557 · names to confirm in the letter (state lives in the dialog). */
  flagState?: ReturnType<typeof useFlags>;
}) {
  const [asking, setAsking] = React.useState(false);
  const shownConsent = useShownConsent(consentVersion);
  const consent = shownConsent.checked;
  const setConsent = shownConsent.set;
  const [pending, start] = React.useTransition();
  const [text, setText] = React.useState<string | null>(null);
  const triggerRef = React.useRef<HTMLButtonElement>(null);
  const ask = () =>
    start(async () => {
      const r = await prepareForJob({ jobRef, versionId, consentVersion: shownConsent.version, kind: "LETTER", language }).catch(() => null);
      // v3 dock and rings: look at the AI queue now, not at the next poll.
      if (r && "ok" in r && r.ok) window.dispatchEvent(new Event("soji:ai-started"));
      if (r?.ok) {
        setAsking(false);
        onRequested();
      } else {
        if (r && !r.ok && r.error === "consent") onConsentStale?.();
        toast.error(r ? prepCopy.errors[r.error] : ui.changes.error);
      }
    });
  const status = letter?.status;
  if (status === "QUEUED" || status === "RUNNING")
    return (
      <p className="v2-body v2-aura v2-aura--soft v2-aura--breathe flex items-center gap-2 rounded-[var(--v2-r-md)] p-3" role="status">
        <Loader2 className="v2-spin size-4 text-v2-brand" aria-hidden /> {status === "QUEUED" ? ui.letter.queued : ui.letter.running}
      </p>
    );
  if (status === "READY" && letter?.letter) {
    const value = text ?? letter.letter;
    const redacted = redactedLine(ui === AI_UI_COPY.pt ? "pt" : ui === AI_UI_COPY.es ? "es" : "en", letter.redactions);
    return (
      <div className="v2-ai-block">
        {redacted && <p className="v2-meta">{redacted}</p>}
        {letter.notVerified && <NotVerifiedLine text={ui.flags.notVerified} />}
        {flagState && <FlagNote flags={flagState.flags} labels={ui.flags} onConfirm={flagState.confirm} busy={flagState.busy} onEdit={() => document.getElementById("prep-letter")?.focus()} />}
        <MessageEditor prepId={letter.id} value={value} onChange={setText} ui={ui} label={ui.letter.title} max={4000} id="prep-letter" />
        <div className="flex flex-wrap gap-2">
          <Button size="sm" variant="secondary" onClick={() => void navigator.clipboard.writeText(value).then(() => toast.success(ui.letter.copied)).catch(() => undefined)}>
            <Copy aria-hidden /> {ui.letter.copy}
          </Button>
          <Button size="sm" variant="secondary" asChild>
            <a href={`${letterBase}/${letter.id}?format=pdf`}>
              <Download aria-hidden /> {ui.letter.pdf}
            </a>
          </Button>
          <Button size="sm" variant="secondary" asChild>
            <a href={`${letterBase}/${letter.id}?format=docx`}>
              <Download aria-hidden /> {ui.letter.word}
            </a>
          </Button>
        </div>
      </div>
    );
  }
  return (
    <div className="v2-ai-block">
      {status === "FAILED" && (
        <p className="v2-meta" role="status">
          {ui.letter.failed}
        </p>
      )}
      {asking ? (
        <AiCostConfirm
          title={ui.letter.cta}
          body={
            <span className="flex flex-col gap-2">
              <span>{ui.letter.body}</span>
              <ConsentBox consented={consented} prepCopy={prepCopy} value={consent} onChange={setConsent} />
            </span>
          }
          cost={cost}
          confirmLabel={ui.letter.ok}
          cancelLabel={ui.confirm.cancel}
          loading={pending}
          disabledReason={!usable ? cost : consented || consent ? undefined : ui.confirm.consentNeeded}
          onConfirm={ask}
          onCancel={() => {
            setAsking(false);
            requestAnimationFrame(() => triggerRef.current?.focus());
          }}
        />
      ) : (
        <Button ref={triggerRef} variant="secondary" className="self-start" onClick={() => setAsking(true)}>
          <ScrollText aria-hidden /> {status === "FAILED" ? ui.letter.retry : ui.letter.cta}
        </Button>
      )}
    </div>
  );
}

/**
 * APP-557/558 · names to confirm of one item (preparation, letter or AI version), confirmed one by one on the server; the
 * card leaves (and the count drops) only after the server saved it.
 */
export function useFlags(kind: "prep" | "cv", itemId: string | null | undefined, initial: FlagView[] | undefined, errorText = "") {
  const [flags, setFlags] = React.useState<FlagView[]>(initial ?? []);
  const [busy, setBusy] = React.useState<string | null>(null);
  // A new item (a letter that became ready while the dialog was open) brings its own flags.
  const [forId, setForId] = React.useState(itemId);
  if (itemId !== forId) {
    setForId(itemId);
    setFlags(initial ?? []);
  }
  const confirm = async (id: string) => {
    if (!itemId) return false;
    setBusy(id);
    const r = await confirmAiFlag(kind, itemId, id).catch(() => null);
    setBusy(null);
    if (r?.ok) setFlags((fs) => fs.map((f) => (f.id === id ? { ...f, confirmed: true } : f)));
    else toast.error(errorText);
    return !!r?.ok;
  };
  return { flags, busy, confirm, open: flags.filter((f) => !f.confirmed).length };
}

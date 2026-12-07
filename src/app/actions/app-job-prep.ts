"use server";

import { after } from "next/server";
import { revalidatePath } from "next/cache";
import { currentAccess } from "@/lib/app/entitlements-server";
import { getAppSettings } from "@/lib/app/settings";
import { jobLetterFor, jobPrepFor, jobPrepUsage, prepSourceVersions, requestJobPrep, runJobPrep, saveGapAnswers, saveJobPrepMessage, confirmPrepFlag, type JobPrepError } from "@/lib/app/job-prep/service";
import { aiRequestsPaused } from "@/lib/app/ai/cost";
import { cleanupFailedCreateSources, hasVisibleCv } from "@/lib/app/ai/create-source";
import { confirmVersionFlag, setChangeDecision } from "@/lib/app/ai/decisions";
import { appDb } from "@/lib/app/db";
import { consentDecision, hasJobPrepConsent, JOB_PREP_CONSENT_VERSION } from "@/lib/app/job-prep/core";

/** "Prepare CV and message with AI" from the job panel (audit 2026-11-25 step 4). Runs right after the response (API worker). */
export async function prepareForJob(input: {
  jobRef: string;
  versionId?: string | null;
  note?: string | null;
  consent: boolean;
  kind?: "FULL" | "MESSAGE" | "LETTER";
  /** APP-557 (A7): the language of the CV and the message. */
  language?: string | null;
  /** APP-556 M7: only the message's language (en | pt | es). */
  messageLanguage?: "en" | "pt" | "es" | "fr" | "de" | "it";
  /** APP-557 (A3): "Gerar de novo com isto" from this ready preparation. */
  regenerateFrom?: string | null;
}): Promise<{ ok: true; id: string } | { ok: false; error: JobPrepError | "signed_out" }> {
  const { account, ent } = await currentAccess();
  if (!account) return { ok: false, error: "signed_out" };
  if (!ent.paid || ent.readOnly) return { ok: false, error: "quota" };
  if (typeof input.jobRef !== "string" || input.jobRef.length > 200) return { ok: false, error: "invalid" };
  // APP-552 · consent once per account: stored (current text) → fine; ticked now → stored; neither → refused, nothing sent.
  const stored = await appDb().academyLearner.findUnique({ where: { id: account.id }, select: { jobPrepConsentAt: true, jobPrepConsentVersion: true } });
  const decision = consentDecision(stored, input.consent === true);
  if (decision === "refuse") return { ok: false, error: "consent" };
  const kind = input.kind === "MESSAGE" || input.kind === "LETTER" ? input.kind : "FULL";
  const r = await requestJobPrep(
    account,
    ent,
    {
      jobRef: input.jobRef,
      versionId: input.versionId ?? null,
      note: input.note ?? null,
      kind,
      language: typeof input.language === "string" ? input.language : null,
      messageLanguage: typeof input.messageLanguage === "string" ? input.messageLanguage : null,
      regenerateFrom: typeof input.regenerateFrom === "string" ? input.regenerateFrom : null,
    },
    new Date(),
  );
  if (!r.ok) return r;
  // QA I2: the consent the person ticked is stored only once the request passed every check (never on a refused one).
  if (decision === "store") await appDb().academyLearner.update({ where: { id: account.id }, data: { jobPrepConsentAt: new Date(), jobPrepConsentVersion: JOB_PREP_CONSENT_VERSION } });
  if (!r.existing) after(() => runJobPrep(r.id).catch(() => undefined));
  revalidatePath("/[locale]/app", "layout");
  return { ok: true, id: r.id };
}

/** Panel state for one role: the allowance and the preparation, if any. Polled while one is running. */
export async function jobPrepState(jobRef: string) {
  const { account, ent } = await currentAccess();
  if (!account || typeof jobRef !== "string" || jobRef.length > 200) return null;
  const [usage, prep, versions, settings, consent, letter, paused, cvCount] = await Promise.all([
    jobPrepUsage(account.id, ent, new Date()),
    jobPrepFor(account.id, jobRef),
    ent.paid ? prepSourceVersions(account.id) : [],
    getAppSettings(),
    appDb().academyLearner.findUnique({ where: { id: account.id }, select: { jobPrepConsentAt: true, jobPrepConsentVersion: true } }),
    jobLetterFor(account.id, jobRef),
    aiRequestsPaused(new Date()),
    hasVisibleCv(account.id),
    cleanupFailedCreateSources(account.id).catch(() => 0),
  ]);
  return {
    enabled: settings.jobPrepEnabled,
    paid: ent.paid && !ent.readOnly,
    usage,
    prep,
    versions,
    consented: hasJobPrepConsent(consent),
    /** APP-557 (A4): the cover letter of this role, if one was asked for. */
    letter,
    /** APP-559: the monthly AI cap is reached; queued items wait and new ones are refused, nothing is spent. */
    paused,
    /** APP-558 (A5): the person has a CV (a version or an uploaded file); without one, AI preparations wait for it. */
    hasCv: cvCount,
  };
}

/** APP-552 · Definições: withdraw the AI consent. The next AI preparation asks again; queued ones stop (the worker checks). */
export async function withdrawJobPrepConsent(): Promise<{ ok: true; at: string | null } | { ok: false; error: "signed_out" }> {
  const { account } = await currentAccess();
  if (!account) return { ok: false, error: "signed_out" };
  const row = await appDb().academyLearner.findUnique({ where: { id: account.id }, select: { jobPrepConsentAt: true, jobPrepConsentVersion: true } });
  await appDb().academyLearner.update({ where: { id: account.id }, data: { jobPrepConsentAt: null, jobPrepConsentVersion: null } });
  return { ok: true, at: hasJobPrepConsent(row) ? row!.jobPrepConsentAt!.toISOString() : null };
}

/** Desfazer of the withdrawal: puts back the consent just withdrawn (only a past date, only for the current text). */
export async function restoreJobPrepConsent(at: string): Promise<{ ok: boolean }> {
  const { account } = await currentAccess();
  const d = typeof at === "string" ? new Date(at) : null;
  if (!account || !d || Number.isNaN(d.getTime()) || d.getTime() > Date.now()) return { ok: false };
  await appDb().academyLearner.update({ where: { id: account.id }, data: { jobPrepConsentAt: d, jobPrepConsentVersion: JOB_PREP_CONSENT_VERSION } });
  return { ok: true };
}

/** APP-557 (A3) · the person's answers to the gaps of a ready preparation ("Sim, onde usei" / "Não"). Free, no AI. */
export async function saveJobPrepGaps(prepId: string, answers: unknown): Promise<{ ok: boolean; errors: Record<string, "contact_in_text" | "injection"> }> {
  const { account } = await currentAccess();
  if (!account || typeof prepId !== "string") return { ok: false, errors: {} };
  const r = await saveGapAnswers(account.id, prepId, answers);
  return r ? { ok: true, errors: r.errors } : { ok: false, errors: {} };
}

/** APP-557 (A4) · the edited short message (or letter). Free, no AI. */
export async function saveJobPrepText(prepId: string, text: string): Promise<{ ok: boolean }> {
  const { account } = await currentAccess();
  if (!account || typeof prepId !== "string" || typeof text !== "string") return { ok: false };
  return { ok: await saveJobPrepMessage(account.id, prepId, text) };
}

/** APP-557/558 · accept or decline one AI change in a version (the original never changes). Free, no AI. */
export async function decideCvChange(versionId: string, changeId: string, accept: boolean) {
  const { account, ent } = await currentAccess();
  if (!account || !ent.paid || ent.readOnly || typeof versionId !== "string" || typeof changeId !== "string") return null;
  const r = await setChangeDecision(account.id, versionId, changeId, accept === true);
  if (r) revalidatePath("/[locale]/app/profile", "page");
  return r;
}

/** APP-557/558 · "Está certo" on a name to confirm: a preparation or letter (`prep`) or an AI CV version (`cv`). Free. */
export async function confirmAiFlag(kind: "prep" | "cv", itemId: string, flagId: string): Promise<{ ok: boolean }> {
  const { account } = await currentAccess();
  if (!account || typeof itemId !== "string" || typeof flagId !== "string" || flagId.length > 40) return { ok: false };
  const ok = kind === "cv" ? await confirmVersionFlag(account.id, itemId, flagId) : await confirmPrepFlag(account.id, itemId, flagId);
  if (ok && kind === "cv") revalidatePath("/[locale]/app/profile", "page");
  return { ok };
}

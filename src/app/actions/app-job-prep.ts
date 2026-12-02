"use server";

import { after } from "next/server";
import { revalidatePath } from "next/cache";
import { currentAccess } from "@/lib/app/entitlements-server";
import { getAppSettings } from "@/lib/app/settings";
import { jobPrepFor, jobPrepUsage, prepSourceVersions, requestJobPrep, runJobPrep, type JobPrepError } from "@/lib/app/job-prep/service";
import { appDb } from "@/lib/app/db";
import { consentDecision, hasJobPrepConsent, JOB_PREP_CONSENT_VERSION } from "@/lib/app/job-prep/core";

/** "Prepare CV and message with AI" from the job panel (audit 2026-11-25 step 4). Runs right after the response (API worker). */
export async function prepareForJob(input: { jobRef: string; versionId?: string | null; note?: string | null; consent: boolean; kind?: "FULL" | "MESSAGE"; messageLanguage?: "en" | "pt" | "es" | "fr" | "de" | "it" }): Promise<{ ok: true; id: string } | { ok: false; error: JobPrepError | "signed_out" }> {
  const { account, ent } = await currentAccess();
  if (!account) return { ok: false, error: "signed_out" };
  if (!ent.paid || ent.readOnly) return { ok: false, error: "quota" };
  if (typeof input.jobRef !== "string" || input.jobRef.length > 200) return { ok: false, error: "invalid" };
  // APP-552 · consent once per account: stored (current text) → fine; ticked now → stored; neither → refused, nothing sent.
  const stored = await appDb().academyLearner.findUnique({ where: { id: account.id }, select: { jobPrepConsentAt: true, jobPrepConsentVersion: true } });
  const decision = consentDecision(stored, input.consent === true);
  if (decision === "refuse") return { ok: false, error: "consent" };
  if (decision === "store") await appDb().academyLearner.update({ where: { id: account.id }, data: { jobPrepConsentAt: new Date(), jobPrepConsentVersion: JOB_PREP_CONSENT_VERSION } });
  const r = await requestJobPrep(account, ent, { jobRef: input.jobRef, versionId: input.versionId ?? null, note: input.note ?? null, kind: input.kind === "MESSAGE" ? "MESSAGE" : "FULL", messageLanguage: typeof input.messageLanguage === "string" ? input.messageLanguage : null }, new Date());
  if (!r.ok) return r;
  if (!r.existing) after(() => runJobPrep(r.id).catch(() => undefined));
  revalidatePath("/[locale]/app", "layout");
  return { ok: true, id: r.id };
}

/** Panel state for one role: the allowance and the preparation, if any. Polled while one is running. */
export async function jobPrepState(jobRef: string) {
  const { account, ent } = await currentAccess();
  if (!account || typeof jobRef !== "string" || jobRef.length > 200) return null;
  const [usage, prep, versions, settings, consent] = await Promise.all([
    jobPrepUsage(account.id, ent, new Date()),
    jobPrepFor(account.id, jobRef),
    ent.paid ? prepSourceVersions(account.id) : [],
    getAppSettings(),
    appDb().academyLearner.findUnique({ where: { id: account.id }, select: { jobPrepConsentAt: true, jobPrepConsentVersion: true } }),
  ]);
  return { enabled: settings.jobPrepEnabled, paid: ent.paid && !ent.readOnly, usage, prep, versions, consented: hasJobPrepConsent(consent) };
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

"use server";

import { ensureCvFromProfile } from "@/lib/app/base-cv";
import { after } from "next/server";
import { revalidatePath } from "next/cache";
import { currentAccess } from "@/lib/app/entitlements-server";
import { getAppSettings } from "@/lib/app/settings";
import { jobLetterFor, jobPrepFor, jobPrepUsage, prepSourceVersions, requestJobPrep, runJobPrep, saveGapAnswers, saveJobPrepMessage, confirmPrepFlag, type JobPrepError } from "@/lib/app/job-prep/service";
import { aiRequestsPaused } from "@/lib/app/ai/cost";
import { cleanupFailedCreateSources, hasVisibleCv } from "@/lib/app/ai/create-source";
import { confirmVersionFlag, setChangeDecision } from "@/lib/app/ai/decisions";
import { appDb } from "@/lib/app/db";
import { cvGaps, type CvGap } from "@/lib/app/profile";
import { prepEntFor } from "@/lib/pro/onda-b-server";
import { prepLettersFor } from "@/lib/app/prep-letters-server";
import { consentDecision, consentProviders, currentJobPrepConsentVersion, hasJobPrepConsent, requestProviders } from "@/lib/app/job-prep/core";

/** "Prepare CV and message with AI" from the job panel (audit 2026-11-25 step 4). Runs right after the response (API worker). */
export async function prepareForJob(input: {
  jobRef: string;
  versionId?: string | null;
  note?: string | null;
  /** R4-M1 · the version of the consent text the client showed and the person ticked (never a bare true). */
  consentVersion?: string | null;
  /** Part 2 (prep_letters): "PAIR" = the cover letter and the message for 1 credit. */
  kind?: "FULL" | "MESSAGE" | "LETTER" | "PAIR";
  /** APP-557 (A7): the language of the CV and the message. */
  language?: string | null;
  /** APP-556 M7: only the message's language (en | pt | es). */
  messageLanguage?: "en" | "pt" | "es" | "fr" | "de" | "it";
  /** APP-557 (A3): "Gerar de novo com isto" from this ready preparation. */
  regenerateFrom?: string | null;
  /** "Partir de: O meu perfil": a new base CV from the profile. */
  fromProfile?: boolean;
}): Promise<{ ok: true; id: string } | { ok: false; error: JobPrepError | "signed_out" }> {
  const { account, ent: base } = await currentAccess();
  if (!account) return { ok: false, error: "signed_out" };
  // Onda B: a free account gets 1 AI preparation, then the packs it bought.
  const ent = await prepEntFor(account, base);
  if (!ent.paid || ent.readOnly) return { ok: false, error: "quota" };
  if (typeof input.jobRef !== "string" || input.jobRef.length > 200) return { ok: false, error: "invalid" };
  // APP-552 · consent once per account: stored (current text) → fine; ticked now → stored; neither → refused, nothing sent.
  // Codex provider: which text is current depends on the admin switch "ai_codex_consent" (off = the production text).
  const codexOn = (await getAppSettings()).aiCodexConsent;
  const stored = await appDb().academyLearner.findUnique({ where: { id: account.id }, select: { jobPrepConsentAt: true, jobPrepConsentVersion: true } });
  const decision = consentDecision(stored, input.consentVersion, codexOn);
  if (decision === "refuse") return { ok: false, error: "consent" };
  // Part 2 (Pedro 16/12): with prep_letters on, no new AI-tailored CV per job; "PAIR" = letter + message (1 credit).
  const letters = await prepLettersFor(account);
  if (input.kind === "PAIR" && !letters) return { ok: false, error: "invalid" };
  const pair = input.kind === "PAIR";
  const kind = pair ? "MESSAGE" : input.kind === "MESSAGE" || input.kind === "LETTER" ? input.kind : "FULL";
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
      fromProfile: input.fromProfile === true,
      pair,
      noTailoredCv: letters,
    },
    new Date(),
  );
  if (!r.ok) return r;
  // QA I2: the consent the person ticked is stored only once the request passed every check (never on a refused one).
  if (decision === "store") await appDb().academyLearner.update({ where: { id: account.id }, data: { jobPrepConsentAt: new Date(), jobPrepConsentVersion: currentJobPrepConsentVersion(codexOn), jobPrepConsentPrevAt: null, jobPrepConsentPrevVersion: null } });
  if (!r.existing) after(() => runJobPrep(r.id).catch(() => undefined));
  const letterId = r.letterId;
  if (letterId) after(() => runJobPrep(letterId).catch(() => undefined));
  revalidatePath("/[locale]/app", "layout");
  return { ok: true, id: r.id };
}

/** Panel state for one role: the allowance and the preparation, if any. Polled while one is running. */
export async function jobPrepState(jobRef: string) {
  const { account, ent: base } = await currentAccess();
  if (!account || typeof jobRef !== "string" || jobRef.length > 200) return null;
  const ent = await prepEntFor(account, base);
  // CV Studio: a CV that only lives in the profile becomes one editable "CV base", so "Partir de" can pick it.
  await ensureCvFromProfile(account);
  const [usage, prep, versions, settings, consent, letter, cvCount, profileGaps] = await Promise.all([
    jobPrepUsage(account.id, ent, new Date()),
    jobPrepFor(account.id, jobRef),
    ent.paid ? prepSourceVersions(account.id) : [],
    getAppSettings(),
    appDb().academyLearner.findUnique({ where: { id: account.id }, select: { jobPrepConsentAt: true, jobPrepConsentVersion: true } }),
    jobLetterFor(account.id, jobRef),
    hasVisibleCv(account.id),
    cvProfileGaps(account.id),
    cleanupFailedCreateSources(account.id).catch(() => 0),
  ]);
  // R2-m3 · paused for THIS account: what its consent (or the text it would be asked for) allows.
  const paused = await aiRequestsPaused(new Date(), requestProviders(consent, settings.aiCodexConsent));
  // Part 2 (prep_letters): letter + message per job in place of the tailored CV.
  const letters = await prepLettersFor(account);
  return {
    enabled: settings.jobPrepEnabled,
    paid: ent.paid && !ent.readOnly,
    usage,
    prep,
    versions,
    consented: hasJobPrepConsent(consent, settings.aiCodexConsent),
    /** R4-M1 · the version of the consent text this state shows; the client sends it back when the person ticks the box. */
    consentVersion: currentJobPrepConsentVersion(settings.aiCodexConsent),
    /** Codex provider · the switch "ai_codex_consent": the panel shows the consent text naming Anthropic and OpenAI. */
    codexConsent: settings.aiCodexConsent,
    /** APP-557 (A4): the cover letter of this role, if one was asked for. */
    letter,
    /** APP-559: the monthly AI cap is reached; queued items wait and new ones are refused, nothing is spent. */
    paused,
    /** APP-558 (A5): the person has a CV (a version or an uploaded file); without one, AI preparations wait for it. */
    hasCv: cvCount,
    /** What a CV made from the profile would miss (Pedro 14/12: suggest completing the profile before preparing from it). */
    profileGaps,
    /** Part 2 (prep_letters on): no new tailored CV; the AI writes the letter and the message (1 credit together). */
    letters,
  };
}

/**
 * APP-552 · Definições: withdraw the AI consent. The next AI preparation asks again; queued ones stop (the worker checks).
 * R2-i1 · the consent withdrawn is kept on the server (prev columns) only so "Desfazer" can put back exactly that one.
 */
export async function withdrawJobPrepConsent(): Promise<{ ok: true; at: string | null } | { ok: false; error: "signed_out" }> {
  const { account } = await currentAccess();
  if (!account) return { ok: false, error: "signed_out" };
  const row = await appDb().academyLearner.findUnique({ where: { id: account.id }, select: { jobPrepConsentAt: true, jobPrepConsentVersion: true } });
  const had = consentProviders(row, true).length > 0;
  await appDb().academyLearner.update({
    where: { id: account.id },
    data: { jobPrepConsentAt: null, jobPrepConsentVersion: null, jobPrepConsentPrevAt: had ? row!.jobPrepConsentAt : null, jobPrepConsentPrevVersion: had ? row!.jobPrepConsentVersion : null },
  });
  return { ok: true, at: had ? row!.jobPrepConsentAt!.toISOString() : null };
}

/**
 * Desfazer of the withdrawal (R2-i1): puts back the consent just withdrawn, and only that one: the date must be exactly the
 * one the server kept at withdrawal, and the text restored is the one that was withdrawn (never upgraded to the current one).
 */
export async function restoreJobPrepConsent(at: string): Promise<{ ok: boolean }> {
  const { account } = await currentAccess();
  const d = typeof at === "string" ? new Date(at) : null;
  if (!account || !d || Number.isNaN(d.getTime())) return { ok: false };
  const row = await appDb().academyLearner.findUnique({ where: { id: account.id }, select: { jobPrepConsentAt: true, jobPrepConsentPrevAt: true, jobPrepConsentPrevVersion: true } });
  if (!row || row.jobPrepConsentAt || !row.jobPrepConsentPrevAt || !row.jobPrepConsentPrevVersion || row.jobPrepConsentPrevAt.getTime() !== d.getTime()) return { ok: false };
  const done = await appDb().academyLearner.updateMany({
    where: { id: account.id, jobPrepConsentAt: null, jobPrepConsentPrevAt: row.jobPrepConsentPrevAt },
    data: { jobPrepConsentAt: row.jobPrepConsentPrevAt, jobPrepConsentVersion: row.jobPrepConsentPrevVersion, jobPrepConsentPrevAt: null, jobPrepConsentPrevVersion: null },
  });
  return { ok: done.count === 1 };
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

/** The parts a CV built from the profile needs and the profile does not have yet. */
async function cvProfileGaps(accountId: string): Promise<CvGap[]> {
  const db = appDb();
  const [p, exps, skills, edu] = await Promise.all([
    db.proProfile.findUnique({ where: { accountId }, select: { headline: true, summary: true } }),
    db.proExperience.findMany({ where: { accountId }, select: { bullets: true } }),
    db.proSkill.count({ where: { accountId } }),
    db.proEducation.count({ where: { accountId } }),
  ]);
  return cvGaps({ headline: p?.headline, summary: p?.summary, experiences: exps.map((e) => (Array.isArray(e.bullets) ? e.bullets.length : 0)), skills, education: edu });
}

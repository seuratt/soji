"use server";

import { appDb } from "@/lib/app/db";
import { revalidatePath } from "next/cache";
import { currentAccess } from "@/lib/app/entitlements-server";
import { createRateLimiter } from "@/lib/rate-limit";
import { createCvFromAnswers, createRequest, type RequestError } from "@/lib/app/cv-ai/service";
import type { AiKind } from "@/lib/app/cv-ai/core";
import { cvAiConsentData, cvConsentShownIsCurrent, hasCvAiConsent } from "@/lib/app/job-prep/core";
import { getAppSettings } from "@/lib/app/settings";

/**
 * "Improve with AI" and "Other language" (spec CV IA §7.1, §8.1). Checked on the server, never only in the UI:
 * fully paid plan (`cvAi:edit` — a trial gets `forbidden_trial`), the version belongs to the account, 10 requests an hour,
 * a one-time consent before the first CV leaves for an AI service, and no free text from the person in the request.
 */
export type CvAiActionError = RequestError | "signed_out" | "forbidden" | "forbidden_trial" | "rate_limited";
export type CvAiActionResult = { ok: true; id: string } | { ok: false; error: CvAiActionError };

const limiter = createRateLimiter({ limit: 10, windowMs: 3_600_000, globalLimit: 2000 });

export async function requestCvAi(versionId: string, kind: AiKind, targetLocale?: string | null, opts: { consentVersion?: string | null; answers?: { question: string; answer: string }[] } = {}): Promise<CvAiActionResult> {
  const { account, ent } = await currentAccess();
  if (!account) return { ok: false, error: "signed_out" };
  if (!ent.can("cvAi", "edit") || ent.readOnly) return { ok: false, error: "forbidden" };
  if (kind !== "REVIEW" && kind !== "LANGUAGE") return { ok: false, error: "not_found" };
  if (typeof versionId !== "string" || !versionId) return { ok: false, error: "not_found" };
  // Codex provider (Pedro, 2026-12-08, decision 1): switch "ai_codex_consent" off → exactly production (any stored date
  // counts); on → only the "2026-12-08" text (naming Anthropic and OpenAI) counts, and ticking stores that version.
  // R4-M1 · stored only when the client showed the CURRENT text (its version comes back); else "consent" → the new text.
  const codexOn = (await getAppSettings()).aiCodexConsent;
  if (!hasCvAiConsent(account, codexOn)) {
    if (!cvConsentShownIsCurrent(opts.consentVersion, codexOn)) return { ok: false, error: "consent" };
    await appDb().academyLearner.update({ where: { id: account.id }, data: cvAiConsentData(codexOn, new Date()) });
  }
  if (!limiter.check(account.id).ok) return { ok: false, error: "rate_limited" };
  const answers = kind === "REVIEW" && Array.isArray(opts.answers) ? opts.answers.filter((a) => a && typeof a.question === "string" && typeof a.answer === "string").slice(0, 5) : undefined;
  const r = await createRequest(account, { versionId, kind, targetLocale: kind === "LANGUAGE" ? targetLocale ?? null : null, answers }, new Date(), { paid: ent.paid, trial: ent.trialLimited, freePrep: !!ent.freePrep, granted: ent.granted });
  if (r.ok) revalidatePath("/[locale]/app/profile", "page");
  return r;
}

/** Throws away an AI version the person does not want (the request stays as history and still counts for the week). */
export async function discardAiVersion(versionId: string): Promise<{ ok: boolean }> {
  const { account, ent } = await currentAccess();
  if (!account || !ent.can("cvVersions", "edit")) return { ok: false };
  const v = await appDb().cvVersion.findFirst({ where: { id: versionId, accountId: account.id, source: { in: ["AI_REVIEW", "AI_LANG"] } } });
  if (!v) return { ok: false };
  await appDb().$transaction([
    appDb().cvVersion.delete({ where: { id: v.id } }),
    appDb().proApplication.updateMany({ where: { accountId: account.id, cvVersionId: v.id }, data: { cvVersionId: null } }),
    appDb().aiCvRequest.updateMany({ where: { accountId: account.id, resultVersionId: v.id }, data: { resultVersionId: null } }),
  ]);
  revalidatePath("/[locale]/app/profile", "page");
  return { ok: true };
}

/**
 * APP-558 (A5) · "Criar o meu CV": the guided answers go to the AI (CREATE, 1 of the weekly pool, failures never count).
 * Rate limit here; plan, consent, PII (one function for every free-text field) and limits are checked by the service.
 */
export async function createCvWithAi(answers: unknown, opts: { consentVersion?: string | null } = {}): Promise<CvAiActionResult | { ok: false; error: "invalid" }> {
  const { account, ent } = await currentAccess();
  if (!account) return { ok: false, error: "signed_out" };
  if (!limiter.check(account.id).ok) return { ok: false, error: "rate_limited" };
  // The server checks plan (Pro or the free week, from the one pool), the AI consent, PII and the version limit (APP-556).
  const r = await createCvFromAnswers(account, ent, answers, new Date(), { consentVersion: typeof opts.consentVersion === "string" ? opts.consentVersion : null });
  if (r.ok) revalidatePath("/[locale]/app/profile", "page");
  return r;
}

/**
 * R4-M2 · Definições: withdraw the CV-AI consent (review / other language). The next review or translation asks again;
 * queued ones stop (claim: no consent). The consent withdrawn is kept on the server only so "Desfazer" can put back that one.
 */
export async function withdrawCvAiConsent(): Promise<{ ok: true; at: string | null } | { ok: false; error: "signed_out" }> {
  const { account } = await currentAccess();
  if (!account) return { ok: false, error: "signed_out" };
  const row = await appDb().academyLearner.findUnique({ where: { id: account.id }, select: { cvAiConsentAt: true, cvAiConsentVersion: true } });
  const had = !!row?.cvAiConsentAt;
  await appDb().academyLearner.update({
    where: { id: account.id },
    data: { cvAiConsentAt: null, cvAiConsentVersion: null, cvAiConsentPrevAt: had ? row!.cvAiConsentAt : null, cvAiConsentPrevVersion: had ? row!.cvAiConsentVersion : null },
  });
  revalidatePath("/[locale]/app/profile", "page");
  return { ok: true, at: had ? row!.cvAiConsentAt!.toISOString() : null };
}

/**
 * Desfazer of the CV-AI withdrawal (R4-M2): only the consent just withdrawn (the date must be exactly the one kept), with
 * the text that was withdrawn (never upgraded), and only once (the kept copy is cleared in the same write).
 */
export async function restoreCvAiConsent(at: string): Promise<{ ok: boolean }> {
  const { account } = await currentAccess();
  const d = typeof at === "string" ? new Date(at) : null;
  if (!account || !d || Number.isNaN(d.getTime())) return { ok: false };
  const row = await appDb().academyLearner.findUnique({ where: { id: account.id }, select: { cvAiConsentAt: true, cvAiConsentPrevAt: true, cvAiConsentPrevVersion: true } });
  if (!row || row.cvAiConsentAt || !row.cvAiConsentPrevAt || row.cvAiConsentPrevAt.getTime() !== d.getTime()) return { ok: false };
  const done = await appDb().academyLearner.updateMany({
    where: { id: account.id, cvAiConsentAt: null, cvAiConsentPrevAt: row.cvAiConsentPrevAt },
    data: { cvAiConsentAt: row.cvAiConsentPrevAt, cvAiConsentVersion: row.cvAiConsentPrevVersion, cvAiConsentPrevAt: null, cvAiConsentPrevVersion: null },
  });
  if (done.count === 1) revalidatePath("/[locale]/app/profile", "page");
  return { ok: done.count === 1 };
}

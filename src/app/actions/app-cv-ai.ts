"use server";

import { appDb } from "@/lib/app/db";
import { revalidatePath } from "next/cache";
import { currentAccess } from "@/lib/app/entitlements-server";
import { createRateLimiter } from "@/lib/rate-limit";
import { createCvFromAnswers, createRequest, type RequestError } from "@/lib/app/cv-ai/service";
import type { AiKind } from "@/lib/app/cv-ai/core";
import { cvAiConsentData, hasCvAiConsent } from "@/lib/app/job-prep/core";
import { getAppSettings } from "@/lib/app/settings";

/**
 * "Improve with AI" and "Other language" (spec CV IA §7.1, §8.1). Checked on the server, never only in the UI:
 * fully paid plan (`cvAi:edit` — a trial gets `forbidden_trial`), the version belongs to the account, 10 requests an hour,
 * a one-time consent before the first CV leaves for an AI service, and no free text from the person in the request.
 */
export type CvAiActionError = RequestError | "signed_out" | "forbidden" | "forbidden_trial" | "rate_limited";
export type CvAiActionResult = { ok: true; id: string } | { ok: false; error: CvAiActionError };

const limiter = createRateLimiter({ limit: 10, windowMs: 3_600_000, globalLimit: 2000 });

export async function requestCvAi(versionId: string, kind: AiKind, targetLocale?: string | null, opts: { consent?: boolean; answers?: { question: string; answer: string }[] } = {}): Promise<CvAiActionResult> {
  const { account, ent } = await currentAccess();
  if (!account) return { ok: false, error: "signed_out" };
  if (!ent.can("cvAi", "edit") || ent.readOnly) return { ok: false, error: "forbidden" };
  if (kind !== "REVIEW" && kind !== "LANGUAGE") return { ok: false, error: "not_found" };
  if (typeof versionId !== "string" || !versionId) return { ok: false, error: "not_found" };
  // Codex provider (Pedro, 2026-12-08, decision 1): switch "ai_codex_consent" off → exactly production (any stored date
  // counts); on → only the "2026-12-08" text (naming Anthropic and OpenAI) counts, and ticking stores that version.
  const codexOn = (await getAppSettings()).aiCodexConsent;
  if (!hasCvAiConsent(account, codexOn)) {
    if (!opts.consent) return { ok: false, error: "consent" };
    await appDb().academyLearner.update({ where: { id: account.id }, data: cvAiConsentData(codexOn, new Date()) });
  }
  if (!limiter.check(account.id).ok) return { ok: false, error: "rate_limited" };
  const answers = kind === "REVIEW" && Array.isArray(opts.answers) ? opts.answers.filter((a) => a && typeof a.question === "string" && typeof a.answer === "string").slice(0, 5) : undefined;
  const r = await createRequest(account, { versionId, kind, targetLocale: kind === "LANGUAGE" ? targetLocale ?? null : null, answers }, new Date(), { paid: ent.paid, trial: ent.trialLimited });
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
export async function createCvWithAi(answers: unknown, opts: { consent?: boolean } = {}): Promise<CvAiActionResult | { ok: false; error: "invalid" }> {
  const { account, ent } = await currentAccess();
  if (!account) return { ok: false, error: "signed_out" };
  if (!limiter.check(account.id).ok) return { ok: false, error: "rate_limited" };
  // The server checks plan (Pro or the free week, from the one pool), the AI consent, PII and the version limit (APP-556).
  const r = await createCvFromAnswers(account, ent, answers, new Date(), { consent: opts.consent === true });
  if (r.ok) revalidatePath("/[locale]/app/profile", "page");
  return r;
}

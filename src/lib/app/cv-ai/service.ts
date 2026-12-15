import { appDb, usingAppPostgres } from "@/lib/app/db";
import { Prisma } from "@prisma/client";
import { getEntitlement, type Entitlement } from "@/lib/app/entitlements";
import { prepEntFor } from "@/lib/pro/onda-b-server";
import { getAppSettings } from "@/lib/app/settings";
import { appLocale, appPath } from "@/lib/app/copy";
import { CV_COPY } from "@/lib/app/copy-cv";
import { cvDocSchema } from "@/lib/app/cv-doc";
import { notify } from "@/lib/app/notifications";
import { analyzeDoc, safeScore } from "@/lib/app/cv-score";
import { loadScoreCtx } from "@/lib/app/cv-score-ctx";
import { engineBrief, type EngineBrief } from "@/lib/cv/queue";
import { docToText, isCvDocLocale, type CvDoc } from "@/lib/cv/render";
import { aiPaused, aiRequestsPaused, noteCodexWorker } from "@/lib/app/ai/cost";
import { claimOpen, freeRetryAfter, itemProviders, leaseExpiry, LEGACY_OFFER, MAX_FREE_RETRIES, type ClaimOffer } from "@/lib/app/ai/routing";
import { aiCreditState, type CreditEnt } from "@/lib/app/ai/quota";
import { chargeCredits, creditCost, SPEND_KIND } from "@/lib/app/ai/credits";
import { consentDecision, currentJobPrepConsentVersion, cvAiConsentProviders, cvRequestProviders, requestProviders, type AiProvider } from "@/lib/app/job-prep/core";
import { queuedCvAiIds } from "@/lib/app/ai/claim-query";
import { buildBaseDoc } from "@/lib/app/base-cv";
import { findPIIIn, redactPIIIn } from "@/lib/cv/pii";
import { issueClaimToken, paidUsageInClaim } from "@/lib/app/ai/worker-ops";
import { dropFailedCreateSource } from "@/lib/app/ai/create-source";
import { alertInjection, snippetHash } from "@/lib/app/ai/monitor";
import { cvVerifierInput } from "@/lib/app/ai/verifier-input";
import { applyVerification, verifierIssues, verifierReasons, type VerifierInput } from "@/lib/app/ai/verifier";
import {
  answersForModel,
  answersText,
  answersDocLocale,
  answersLatinShare,
  createAnswersSchema,
  validateCvCreate,
  COUNTED,
  LEASE_MS,
  MAX_ATTEMPTS,
  REVIEWABLE_SOURCES,
  docForAgent,
  redactionsIn,
  quotaWeek,
  validateCvAiResult,
  type AiKind,
  cvAiRules,
} from "./core";

/**
 * CV AI service (spec CV IA §4.2, §7.2, §7.5). The executor (a Claude routine today, the Anthropic API later) only talks to
 * claim() and storeResult(); everything else is plain database work. Nothing here runs while `cv_ai_enabled` is off.
 */
const asDate = (ymd: string) => new Date(`${ymd}T00:00:00Z`);
const EMPTY_DOC = { headline: "", summary: "", experience: [], education: [], skills: [], languages: [], certifications: [], links: [] } as unknown as CvDoc;
const MAX_VERSIONS = 20;

export type RequestError = "disabled" | "paused" | "not_found" | "not_reviewable" | "already_pending" | "quota" | "limit" | "same_language" | "bad_language" | "contact_in_text" | "consent" | "answers_language";

/** @deprecated 2026-12-13: AI usage is in credits (`aiCreditState`); this counts this week's CV AI requests only. */
export async function quotaUsed(accountId: string, now: Date) {
  return appDb().aiCvRequest.count({ where: { accountId, weekOf: asDate(quotaWeek(now)), status: { in: COUNTED } } });
}

/**
 * Queues one request. The account row is locked (SELECT … FOR UPDATE) so two clicks at once cannot both pass the weekly count:
 * MySQL InnoDB serialises them per account. Errors are codes the UI turns into copy.
 */
export async function createRequest(
  account: { id: string },
  input: {
    versionId: string;
    kind: AiKind;
    targetLocale?: string | null;
    /** APP-558 (A6): REVIEW again with the person's answers to the reinforcing questions (real numbers they know). */
    answers?: { question: string; answer: string }[];
  },
  now: Date,
  /**
   * Lead decision 7: the free week's credits can pay for a review or a translation too. 2026-12-13: pass `freePrep`/`granted`
   * too when known (free plan / offered access); without `granted` an active 7-day pass is looked up.
   */
  plan: { paid: boolean; trial: boolean; freePrep?: boolean; granted?: boolean } = { paid: true, trial: false },
): Promise<{ ok: true; id: string } | { ok: false; error: RequestError }> {
  const settings = await getAppSettings();
  if (!settings.cvAiEnabled) return { ok: false, error: "disabled" };
  // APP-559: monthly AI cap reached (and, R2-m3, this request cannot go to a running Codex worker) → refused before anything
  // is stored.
  if (await aiRequestsPaused(now, cvRequestProviders(settings.aiCodexConsent))) return { ok: false, error: "paused" };
  // CREATE has its own entry point (createCvFromAnswers): it starts from answers, not from a version.
  if (input.kind === "CREATE") return { ok: false, error: "not_reviewable" };
  const v = await appDb().cvVersion.findFirst({ where: { id: input.versionId, accountId: account.id } });
  if (!v) return { ok: false, error: "not_found" };
  const parsed = cvDocSchema.safeParse(v.doc);
  if (!parsed.success) return { ok: false, error: "not_found" };
  if (!REVIEWABLE_SOURCES.includes(v.source)) return { ok: false, error: "not_reviewable" };
  let targetLocale: string | null = null;
  if (input.kind === "LANGUAGE") {
    if (!isCvDocLocale(input.targetLocale)) return { ok: false, error: "bad_language" };
    if (input.targetLocale === v.locale) return { ok: false, error: "same_language" };
    targetLocale = input.targetLocale;
  }
  // A6 · reinforcing answers: plain text, bounded, stored as the request input (CREATE's shape). The question is our own
  // wording and goes inside the answer ("question → answer"), because the model sees answers only (B1). Contact data in an
  // answer is refused here, so the person sees it on that answer (QA M1 rule for every answer the person types).
  const owner = await appDb().academyLearner.findUnique({ where: { id: account.id }, select: { name: true } });
  const answers = input.kind === "REVIEW"
    ? (input.answers ?? [])
        .filter((a) => String(a.answer ?? "").trim())
        .slice(0, 5)
        .map((a) => ({ section: "other" as const, question: "", answer: `${String(a.question ?? "").slice(0, 300)} → ${String(a.answer ?? "").replace(/\s+/g, " ").trim().slice(0, 500)}` }))
    : [];
  if (answers.length && findPIIIn(answers.map((a) => a.answer), { names: [owner?.name] })) return { ok: false, error: "contact_in_text" };

  const weekOf = asDate(quotaWeek(now));
  const result = await appDb().$transaction(async (tx) => {
    if (usingAppPostgres()) await tx.$queryRaw`SELECT id FROM "AcademyLearner" WHERE id = ${account.id} FOR UPDATE`;
    else await tx.$queryRaw`SELECT id FROM AcademyLearner WHERE id = ${account.id} FOR UPDATE`;
    const pending = await tx.aiCvRequest.count({ where: { accountId: account.id, versionId: v.id, status: { in: ["QUEUED", "CLAIMED"] } } });
    if (pending) return { ok: false as const, error: "already_pending" as const };
    // 2026-12-13 · one credit balance for every AI kind (a review or a translation costs 2): plan credits first, then extras
    // (JOB_PREP packs ×3, CV_REVIEW packs ×2, rewards ×3); refused when what is left is less than the cost.
    const charge = chargeCredits(await aiCreditState(account.id, { paid: plan.paid, trialLimited: plan.trial, freePrep: plan.freePrep, granted: plan.granted }, now, tx), creditCost(input.kind));
    if (!charge.ok) return { ok: false as const, error: "quota" as const };
    const versions = await tx.cvVersion.count({ where: { accountId: account.id } });
    const open = await tx.aiCvRequest.count({ where: { accountId: account.id, status: { in: ["QUEUED", "CLAIMED"] } } });
    if (versions + open >= MAX_VERSIONS) return { ok: false as const, error: "limit" as const };
    const row = await tx.aiCvRequest.create({
      data: { accountId: account.id, versionId: v.id, kind: input.kind, targetLocale, status: "QUEUED", weekOf, ...(answers.length ? { input: { targetRole: "", answers } as unknown as Prisma.InputJsonValue } : {}) },
    });
    if (charge.fromExtra > 0) await tx.proCredit.create({ data: { accountId: account.id, kind: SPEND_KIND, qty: -charge.fromExtra, ref: row.id } });
    return { ok: true as const, id: row.id };
  });
  return result;
}

// APP-559 M4: the old "50 requests in 24 h" alert is replaced by the AI spend alert (src/lib/app/ai/cost.ts).

export type CvAiItem = {
  id: string;
  kind: AiKind;
  /** Language of `changes[].why` and `notes` (the person's app language). */
  locale: string;
  /** Language the CV is written in now. */
  docLocale: string;
  /** LANGUAGE only. */
  targetLocale: string | null;
  profile: { targetRoles: string[]; languages: { code: string; level: string }[]; country: string | null };
  doc: CvDoc;
  engine: EngineBrief | null;
  /**
   * CREATE only (APP-556): the person's answers (no question wording, no example lists). `doc` is then empty (B1).
   * REVIEW (APP-558, A6): the person's answers to the reinforcing questions ("question → answer"), facts they may add.
   */
  input?: ReturnType<typeof answersForModel>;
  instructions: { rules: string[] };
  /** R3-I2 · issued at claim; sent back with every usage report (idempotency key = token + call index). */
  claimToken: string;
  /** Codex provider · who may run this item (consent ∩ what the worker offers ∩ the € cap), Codex first. */
  providers?: AiProvider[];
};

/** Codex provider · the providers a CV AI request's consent allows: see cvAiConsentProviders (job-prep/core.ts). */
export { cvAiConsentProviders };

/**
 * Gives the runner up to `limit` items. Expired leases go back to the queue; too many attempts, a lost plan or a deleted version → FAILED.
 * Codex provider: `offer` is what the worker can run now (routing.ts); an item no offered provider may run stays queued.
 */
export async function claim(limit: number, now: Date, offer: ClaimOffer = LEGACY_OFFER): Promise<CvAiItem[]> {
  const settings = await getAppSettings();
  if (!settings.cvAiEnabled) return [];
  const codexOn = settings.aiCodexConsent;
  if (offer.providers.includes("codex")) await noteCodexWorker(now);
  // APP-559: monthly cap reached → only Codex may run; a Claude-only worker gets nothing (queued requests wait).
  const capped = await aiPaused(now);
  if (!claimOpen(offer, capped)) return [];
  const expired = await appDb().aiCvRequest.findMany({ where: { status: "CLAIMED", leaseUntil: { lt: now } } });
  for (const e of expired) {
    // A lost lease is the worker's own failure (crash, restart). R4-L2 · free (with back-off) only for an item a
    // provider-aware worker claimed; an old worker's item behaves exactly as in production.
    const what = leaseExpiry(e, MAX_ATTEMPTS, e.providerAware ? await paidUsageInClaim("CV_AI", e.id, e.claimedAt) : false);
    await appDb().aiCvRequest.updateMany({
      where: { id: e.id, status: "CLAIMED", leaseUntil: e.leaseUntil, attempts: e.attempts },
      data:
        what === "free"
          ? { status: "QUEUED", freeRetries: { increment: 1 }, leaseUntil: null, retryAfter: freeRetryAfter(now, e.freeRetries ?? 0) }
          : what === "fail" ? { status: "FAILED", error: "lease expired too many times", finishedAt: now } : { status: "QUEUED", attempts: { increment: 1 }, leaseUntil: null },
    });
    if (what === "fail") await dropFailedCreateSource(e.id); // APP-558 hook: a failed CREATE leaves no CV behind
  }
  const want = Math.min(Math.max(limit, 1), 5);
  const out: CvAiItem[] = [];
  const fail = (id: string, error: string) => appDb().aiCvRequest.update({ where: { id }, data: { status: "FAILED", error, finishedAt: now, leaseUntil: null } }).then(() => dropFailedCreateSource(id)); // APP-558 hook
  // R2-m2 · the scan is filtered in SQL by the account's consent (claim-query.ts): items the offer cannot run are never read,
  // so nothing starves behind them. R2-m1 · items in a free-retry back-off are not returned either.
  const ids = await queuedCvAiIds({ offer, capped, codexOn, now, take: Math.max(want * 3, 10) });
  const rows = ids.length ? await appDb().aiCvRequest.findMany({ where: { id: { in: ids }, status: "QUEUED" }, orderBy: [{ createdAt: "asc" }, { id: "asc" }] }) : [];
  {
    for (const r of rows) {
      if (out.length >= want) break;
      const acc = await appDb().academyLearner.findUnique({ where: { id: r.accountId } });
      // Re-checked in code: the consent may have changed since the scan.
      const consent = acc ? cvAiConsentProviders(r.kind, acc, codexOn) : [];
      const providers = consent.length ? itemProviders(consent, offer, capped) : [];
      // Consent present but nobody offered may run it now: leave it queued (no lease, nothing counted).
      if (consent.length && !providers.length) continue;
      const got = await appDb().aiCvRequest.updateMany({ where: { id: r.id, status: "QUEUED" }, data: { status: "CLAIMED", claimedAt: now, providerAware: offer.aware === true, leaseUntil: new Date(now.getTime() + LEASE_MS) } });
      if (!got.count) continue; // another runner took it
      // CREATE uses the AI pool like a job preparation (the free week may use its 1); review and translation need cvAi.
      // Lead decision 7: every kind uses the one pool, the free week included.
      // Same entitlement as the request (Onda B free preparation included), so a request the App accepted is not failed here.
      const claimEnt = acc && !acc.deletedAt ? await prepEntFor(acc, getEntitlement(acc, now)) : null;
      const allowed = !!claimEnt && claimEnt.paid && !claimEnt.readOnly;
      if (!acc || !allowed) {
        await fail(r.id, "plan_changed");
        continue;
      }
      // No consent: CREATE without the job-prep consent, or (R4-M2) a review/translation whose consent was withdrawn.
      if (!consent.length) {
        await fail(r.id, "no_consent");
        continue;
      }
      const v = await appDb().cvVersion.findFirst({ where: { id: r.versionId, accountId: r.accountId } });
      const parsed = v ? cvDocSchema.safeParse(v.doc) : null;
      // CREATE (B1): the CV is written from the guided answers ONLY, so nothing from the profile base goes along.
      // Round 2 (Lead): contact data is removed from everything sent (CV, answers, profile fields), never refused.
      const doc = !parsed?.success ? null : r.kind === "CREATE" ? EMPTY_DOC : docForAgent(parsed.data as CvDoc, [acc.name]);
      if (!v || !doc) {
        await fail(r.id, "source_deleted");
        continue;
      }
      // CREATE always has answers; a REVIEW may (A6: the reinforcing answers).
      const createInput = r.kind === "CREATE" || (r.kind === "REVIEW" && r.input) ? createAnswersSchema.safeParse(r.input) : null;
      if (createInput && !createInput.success) {
        await fail(r.id, "input_invalid");
        continue;
      }
      const p0 = await appDb().proProfile.findUnique({ where: { accountId: r.accountId }, select: { targetRoles: true, languages: true, country: true, targetField: true } });
      const p = p0 ? { ...p0, ...redactPIIIn({ targetRoles: p0.targetRoles, languages: p0.languages, country: p0.country }, { names: [acc.name] }) } : p0;
      const ctx = await loadScoreCtx(r.accountId);
      let engine: EngineBrief | null = null;
      try {
        const analysis = analyzeDoc(doc, {}, v.locale, ctx);
        engine = engineBrief({ ruleResult: analysis, extractedText: docToText(doc, {}), extractMeta: { fileType: "text" } });
      } catch {
        engine = null;
      }
      const arr = <T,>(x: unknown): T[] => (Array.isArray(x) ? (x as T[]) : []);
      // R3-M4 · contact details removed from what goes to the AI.
      const redactions =
        (r.kind === "CREATE" ? 0 : redactionsIn({ ...(parsed!.data as CvDoc), links: [] }, [acc.name])) +
        (createInput?.success ? redactionsIn(answersForModel(createInput.data), [acc.name]) : 0) +
        (p0 ? redactionsIn([p0.targetRoles, p0.languages, p0.country], [acc.name]) : 0);
      if (redactions) await appDb().aiCvRequest.update({ where: { id: r.id }, data: { redactions } }).catch(() => undefined);
      out.push({
        id: r.id,
        kind: r.kind as AiKind,
        locale: appLocale(acc.locale),
        docLocale: v.locale,
        targetLocale: r.targetLocale,
        profile: { targetRoles: arr<string>(p?.targetRoles), languages: arr<{ code: string; level: string }>(p?.languages), country: p?.country ?? null },
        doc,
        engine,
        ...(createInput?.success ? { input: redactPIIIn(answersForModel(createInput.data), { names: [acc.name] }) } : {}),
        instructions: { rules: cvAiRules(r.kind as AiKind) },
        claimToken: issueClaimToken("CV_AI", r.id, now),
        providers,
      });
    }
  }
  return out;
}

/**
 * Round 9 (owner decision A) · deterministic checks only, no change to the request: the worker calls this before the
 * verifier. 409 not leased, 410 source gone, 422 with issues, or 200 with the verifier's input.
 */
export async function precheckResult(id: string, raw: unknown): Promise<{ ok: boolean; status: number; issues?: string[]; verifierInput?: VerifierInput }> {
  const row = await appDb().aiCvRequest.findUnique({ where: { id } });
  if (!row || row.status !== "CLAIMED") return { ok: false, status: 409 };
  const src = await appDb().cvVersion.findFirst({ where: { id: row.versionId, accountId: row.accountId } });
  const srcDoc = src ? cvDocSchema.safeParse(src.doc) : null;
  if (!src || !srcDoc?.success) return { ok: false, status: 410 };
  const input = row.kind === "CREATE" ? createAnswersSchema.safeParse(row.input) : null;
  if (row.kind === "CREATE" && !input?.success) return { ok: false, status: 410 };
  const owner = await appDb().academyLearner.findUnique({ where: { id: row.accountId }, select: { name: true } });
  const seen = { ...docForAgent(srcDoc.data as CvDoc, [owner?.name]), links: (srcDoc.data as CvDoc).links };
  const checked = row.kind === "CREATE" ? validateCvCreate(raw, srcDoc.data as CvDoc, input!.data!, { softFlags: (await getAppSettings()).aiSoftFlagsMode }) : validateCvAiResult(raw, seen, row.kind as AiKind);
  if (!checked.ok) return { ok: false, status: 422, issues: checked.issues };
  return { ok: true, status: 200, verifierInput: cvVerifierInput(row.kind, seen, row.kind === "CREATE" ? input!.data! : null, raw) };
}

/** Validates and delivers one answer: a new version (the original is never touched), the report, a notification. */
export async function storeResult(id: string, raw: unknown, now: Date, verification?: unknown): Promise<{ ok: boolean; status: number; issues?: string[]; retry?: boolean; reasons?: string[] }> {
  const row = await appDb().aiCvRequest.findUnique({ where: { id } });
  if (!row || row.status !== "CLAIMED") return { ok: false, status: 409 };
  const failNow = async (error: string) => {
    await appDb().aiCvRequest.update({ where: { id }, data: { status: "FAILED", error: error.slice(0, 500), finishedAt: now, leaseUntil: null } });
    await dropFailedCreateSource(id); // APP-558 hook
  };
  // APP-556: a rejected answer keeps the lease 10 more minutes, so the worker re-asks at once with the reasons; the third
  // rejection fails the request (never charged to the person).
  const retry = async (error: string) => {
    const failed = row.attempts + 1 >= MAX_ATTEMPTS;
    await appDb().aiCvRequest.update({
      where: { id },
      data: failed
        ? { status: "FAILED", attempts: { increment: 1 }, leaseUntil: null, error: error.slice(0, 500), finishedAt: now }
        : { status: "CLAIMED", attempts: { increment: 1 }, leaseUntil: new Date(now.getTime() + 10 * 60_000), error: error.slice(0, 500) },
    });
    if (failed) await dropFailedCreateSource(id); // APP-558 hook
    return !failed;
  };
  const src = await appDb().cvVersion.findFirst({ where: { id: row.versionId, accountId: row.accountId } });
  const srcDoc = src ? cvDocSchema.safeParse(src.doc) : null;
  if (!src || !srcDoc?.success) {
    await failNow("source_deleted");
    return { ok: false, status: 410 };
  }
  const input = row.kind === "CREATE" ? createAnswersSchema.safeParse(row.input) : null;
  if (row.kind === "CREATE" && !input?.success) {
    await failNow("input_invalid");
    return { ok: false, status: 410 };
  }
  // Checked against what the model saw: the CV with contact data removed (round 2). A6: a REVIEW asked with answers may use
  // the facts in them (numbers included): they count as source text for the checks.
  const owner = await appDb().academyLearner.findUnique({ where: { id: row.accountId }, select: { name: true } });
  const seen = { ...docForAgent(srcDoc.data as CvDoc, [owner?.name]), links: (srcDoc.data as CvDoc).links } as CvDoc;
  const extra = row.kind === "REVIEW" ? createAnswersSchema.safeParse(row.input) : null;
  const facts = extra?.success ? answersText(extra.data) : "";
  const checkDoc = facts ? { ...seen, summary: [seen.summary, facts].filter(Boolean).join("\n") } : seen;
  const checked = row.kind === "CREATE" ? validateCvCreate(raw, srcDoc.data as CvDoc, input!.data!, { softFlags: (await getAppSettings()).aiSoftFlagsMode }) : validateCvAiResult(raw, checkDoc, row.kind as AiKind);
  if (!checked.ok) {
    // Round 9 (owner decision B): a suspected injection no longer rejects by itself (the failNow("injection") branch is
    // gone); only the fact checks reject, through the normal retry path.
    const again = await retry(`invalid: ${checked.issues.join(",")}`);
    return { ok: false, status: 422, issues: checked.issues, retry: again };
  }
  // Round 9 (owner decision A) · the verifier's verdict: HARD categories reject (an attempt), the rest are soft flags.
  const verdict = applyVerification(verification);
  if (verdict.reject.length) {
    const again = await retry(`verifier: ${verifierReasons(verdict.reject).join(" | ")}`.slice(0, 500));
    return { ok: false, status: 422, issues: verifierIssues(verdict.reject), reasons: verifierReasons(verdict.reject), retry: again };
  }
  // Round 9 (owner decision B) · injection = monitoring: stored with the request (hash only), rate-limited owner alert.
  const injectionRec = checked.injection ? { suspected: true as const, hash: snippetHash(JSON.stringify(raw ?? "").slice(0, 500)), source: "rules" as const } : null;
  if (injectionRec) await alertInjection("CV_AI", id, injectionRec, now);
  // CREATE: the report keeps the questions for real numbers (A5); REVIEW/LANGUAGE: the change list.
  const inj = injectionRec ? { injection: injectionRec } : {};
  const v = "changes" in checked.result
    ? { cv: checked.cv, result: checked.result, report: { changes: checked.result.changes, notes: checked.result.notes, ...(verdict.flags.length ? { flags: verdict.flags } : {}), ...inj } }
    : { cv: checked.cv, result: checked.result, report: { changes: [], notes: checked.result.notes, questions: checked.result.questions, flags: [...("flags" in checked ? checked.flags : []), ...verdict.flags], ...inj } };

  const acc = await appDb().academyLearner.findUnique({ where: { id: row.accountId } });
  if (!acc) {
    await failNow("account gone");
    return { ok: false, status: 410 };
  }
  const l = appLocale(acc.locale);
  const c = CV_COPY[l];
  const locale = row.kind === "LANGUAGE" && row.targetLocale ? row.targetLocale : src.locale;
  const suffix = row.kind === "LANGUAGE" ? locale.toUpperCase() : c.ai.labelSuffix;
  const label = row.kind === "CREATE" ? `CV · ${c.ai.labelSuffix}` : `${src.label} · ${suffix}`;
  const ctx = await loadScoreCtx(row.accountId);
  const score = safeScore(v.cv, { name: acc.name || undefined, email: acc.email }, locale, ctx);
  await appDb().$transaction(async (tx) => {
    const version = await tx.cvVersion.create({
      data: {
        accountId: row.accountId,
        label: label.slice(0, 80),
        // A created CV is the person's own (written from their answers): MANUAL, so it can be reviewed and translated later.
        source: row.kind === "LANGUAGE" ? "AI_LANG" : row.kind === "CREATE" ? "MANUAL" : "AI_REVIEW",
        locale,
        doc: v.cv as unknown as Prisma.InputJsonValue,
        template: src.template,
        score,
        scoreAt: score === null ? null : now,
        parentId: src.id,
        aiRequestId: row.id,
        // APP-558: the AI's version as it came (per-change accept/decline rebuilds `doc` from it and the parent).
        ...(row.kind === "REVIEW" ? { aiDoc: v.cv as unknown as Prisma.InputJsonValue } : {}),
      },
    });
    await tx.aiCvRequest.update({
      where: { id },
      data: { status: "READY", resultVersionId: version.id, report: v.report as unknown as Prisma.InputJsonValue, error: null, leaseUntil: null, finishedAt: now },
    });
  });
  await notify(row.accountId, "CV_AI_READY", c.ai.readyTitle, { body: src.label, href: appPath(l, "/profile#cvs") }).catch(() => undefined);
  return { ok: true, status: 200 };
}

/** APP-556 · the worker reports an attempt with nothing to submit. Same rules as job prep (`failJobPrep`): the server counts. */
export async function failRequest(id: string, reason: string, mode: { retry: boolean; again?: boolean; free?: boolean }, now = new Date()): Promise<{ ok: boolean; status: number; state?: "QUEUED" | "FAILED" | "CLAIMED"; retry?: boolean; free?: boolean }> {
  const row = await appDb().aiCvRequest.findUnique({ where: { id } });
  if (!row || row.status !== "CLAIMED") return { ok: false, status: 409 };
  // R4-L3 · a paid (non-Codex) call already made in this claim → the failure is not free (it counts as before).
  if (mode.free && (await paidUsageInClaim("CV_AI", id, row.claimedAt))) mode = { retry: true };
  // Codex provider: technical failures go back to the queue without using an attempt (up to MAX_FREE_RETRIES), as in failJobPrep.
  if (mode.free && (row.freeRetries ?? 0) < MAX_FREE_RETRIES) {
    // R2-m1 · not claimed again before a growing back-off, so it does not sit at the head of the queue.
    await appDb().aiCvRequest.update({ where: { id }, data: { status: "QUEUED", freeRetries: { increment: 1 }, leaseUntil: null, retryAfter: freeRetryAfter(now, row.freeRetries ?? 0), error: reason.slice(0, 500) } });
    return { ok: true, status: 200, state: "QUEUED", retry: false, free: true };
  }
  if (mode.free) mode = { retry: true };
  const last = row.attempts + 1 >= MAX_ATTEMPTS;
  if (mode.again && !last) {
    await appDb().aiCvRequest.update({ where: { id }, data: { attempts: { increment: 1 }, leaseUntil: new Date(now.getTime() + 30 * 60_000), error: reason.slice(0, 500) } });
    return { ok: true, status: 200, state: "CLAIMED", retry: true };
  }
  const failed = !mode.retry || mode.again || last;
  await appDb().aiCvRequest.update({ where: { id }, data: { status: failed ? "FAILED" : "QUEUED", attempts: { increment: 1 }, leaseUntil: null, error: reason.slice(0, 500), ...(failed ? { finishedAt: now } : {}) } });
  if (failed) await dropFailedCreateSource(id); // APP-558 hook
  return { ok: true, status: 200, state: failed ? "FAILED" : "QUEUED", retry: false };
}


/**
 * APP-556 (A5) · "Criar o meu CV": queues a CREATE request from the guided answers (the page itself is APP-558).
 * Same rules as a job preparation (fix round 1, I1): the plan's AI credits (2026-12-13: costs 2; Pro 40/month, the free week 3,
 * free none, plus pack/reward credits), the AI consent once per account (ticked now → stored), the version limit, and no personal data
 * in the answers. The new CV arrives as a MANUAL version.
 */
export async function createCvFromAnswers(
  account: { id: string; locale: string },
  ent: Pick<Entitlement, "paid" | "trialLimited" | "readOnly"> & Partial<Pick<Entitlement, "freePrep" | "granted">>,
  rawAnswers: unknown,
  now: Date,
  opts: { consentVersion?: string | null } = {},
): Promise<{ ok: true; id: string } | { ok: false; error: RequestError | "invalid" }> {
  const s = await getAppSettings();
  if (!s.cvAiEnabled) return { ok: false, error: "disabled" };
  const acc = await appDb().academyLearner.findUnique({ where: { id: account.id }, select: { name: true, jobPrepConsentAt: true, jobPrepConsentVersion: true } });
  if (await aiRequestsPaused(now, requestProviders(acc, s.aiCodexConsent))) return { ok: false, error: "paused" };
  if (!ent.paid || ent.readOnly) return { ok: false, error: "quota" };
  const parsed = createAnswersSchema.safeParse(rawAnswers);
  if (!parsed.success) return { ok: false, error: "invalid" };
  const answers = parsed.data;
  if (!acc) return { ok: false, error: "not_found" };
  // Prod 2026-12-14 · answers mostly outside the Latin script cannot be checked word for word: refused before credits.
  if (answersLatinShare(answers) < 0.5) return { ok: false, error: "answers_language" };
  // R4-M1 · CREATE stores the JOB-PREP consent, and only for the version of that text the client showed (L4: the dialog
  // shows the job-prep text).
  const decision = consentDecision(acc, opts.consentVersion, s.aiCodexConsent);
  if (decision === "refuse") return { ok: false, error: "consent" };
  if (decision === "store") await appDb().academyLearner.update({ where: { id: account.id }, data: { jobPrepConsentAt: now, jobPrepConsentVersion: currentJobPrepConsentVersion(s.aiCodexConsent), jobPrepConsentPrevAt: null, jobPrepConsentPrevVersion: null } });
  const l = appLocale(account.locale);
  const weekOf = asDate(quotaWeek(now));
  // The CV is written in the language of the answers (one of the 6 CV languages), never translated by the CREATE.
  const docLocale = answersDocLocale(answers, isCvDocLocale(l) ? l : "en");
  const base = await buildBaseDoc(account.id, docLocale);
  return appDb().$transaction(async (tx) => {
    if (usingAppPostgres()) await tx.$queryRaw`SELECT id FROM "AcademyLearner" WHERE id = ${account.id} FOR UPDATE`;
    else await tx.$queryRaw`SELECT id FROM AcademyLearner WHERE id = ${account.id} FOR UPDATE`;
    // 2026-12-13 · credits: "Criar o meu CV" costs 2, plan credits first, then extras; refused when left < cost.
    const charge = chargeCredits(await aiCreditState(account.id, ent as CreditEnt, now, tx), creditCost("CREATE"));
    if (!charge.ok) return { ok: false as const, error: "quota" as const };
    // The CREATE request holds a BASE version (its source) and will add the created one: two versions within the limit.
    const versions = await tx.cvVersion.count({ where: { accountId: account.id } });
    const open = await tx.aiCvRequest.count({ where: { accountId: account.id, status: { in: ["QUEUED", "CLAIMED"] } } });
    if (versions + open + 2 > MAX_VERSIONS) return { ok: false as const, error: "limit" as const };
    const version = await tx.cvVersion.create({ data: { accountId: account.id, label: "CV", source: "BASE", locale: docLocale, doc: base as unknown as Prisma.InputJsonValue } });
    const row = await tx.aiCvRequest.create({ data: { accountId: account.id, versionId: version.id, kind: "CREATE", status: "QUEUED", weekOf, input: answers as unknown as Prisma.InputJsonValue } });
    if (charge.fromExtra > 0) await tx.proCredit.create({ data: { accountId: account.id, kind: SPEND_KIND, qty: -charge.fromExtra, ref: row.id } });
    return { ok: true as const, id: row.id };
  });
}

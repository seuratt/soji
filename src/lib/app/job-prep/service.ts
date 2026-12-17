import type { Prisma } from "@prisma/client";
import { appDb, usingAppPostgres } from "@/lib/app/db";
import { getAppSettings } from "@/lib/app/settings";
import { aviOn } from "@/lib/app/avi/core";
import { getEntitlement, type Entitlement } from "@/lib/app/entitlements";
import { prepEntFor } from "@/lib/pro/onda-b-server";
import { appLocale, appPath } from "@/lib/app/copy";
import { JOBPREP_COPY } from "@/lib/app/copy-jobprep";
import { cvDocSchema } from "@/lib/app/cv-doc";
import { buildBaseDoc } from "@/lib/app/base-cv";
import { docForAgent, quotaWeek, redactionsIn, REVIEWABLE_SOURCES, type CvChange } from "@/lib/app/cv-ai/core";
import { canApply } from "@/lib/app/eligibility";
import { notify } from "@/lib/app/notifications";
import { safeScore } from "@/lib/app/cv-score";
import { loadScoreCtx } from "@/lib/app/cv-score-ctx";
import { getJobBySlug } from "@/lib/jobs";
import { getTechJob, countryList } from "@/lib/tech-jobs/queries";
import { parseTechRowSlug, techLocation } from "@/lib/app/tech-feed";
import { getWorldRole, parseWorldRowSlug } from "@/lib/app/world-feed";
import { techTextToMarkdown } from "@/lib/app/job-detail";
import { entrySlug } from "@/lib/app/preparation";
import { renderAppEmail } from "@/lib/mail/layout";
import { sendTransactional } from "@/lib/mail/transactional";
import { absoluteUrl } from "@/lib/site";
import { docToText, type CvDoc } from "@/lib/cv/render";
import { CV_SECTION_LABELS, isCvDocLocale } from "@/lib/cv/cv-options";
import { prepAnswersSchema } from "./core";
import { JOB_PREP_COUNTED, JOB_PREP_RULES, MAX_ATTEMPTS, NOTE_MAX_CHARS, messageLocaleOf, consentProviders, requestProviders, keepsCv, prepCredits, prepKind, validateJobPrep, schemaProblemReasons, type JobPrepKind, type JobPrepStatus } from "./core";
import { callJobPrep, IN_APP_WORST_CALL_MS, jobPrepConfigured } from "./ai";
import { extendLease, issueClaimToken, paidUsageInClaim } from "@/lib/app/ai/worker-ops";
import { cvChecklist, cvDocText } from "@/lib/app/job-cv-checklist";
/** Same value as cv-first/guest-offer.ts GUEST_OFFER_EMAIL (that module imports this one). */
const GUEST_OFFER_EMAIL = "guest-offers@system.soji.invalid";
import { workMonths } from "@/lib/app/cv-deduce";
import { LETTER_MAX_CHARS, MESSAGE_MAX_CHARS, cleanGapAnswers, confirmedFacts, gapFactProblem, gapKindOf, gapPii, type GapAnswer, type GapFact, type GapKind } from "./core";
export { cleanGapAnswers, confirmedFacts, type GapAnswer } from "./core";
import { alertInjection, injectionSnippet, snippetHash } from "@/lib/app/ai/monitor";
import { applyVerification, verifierIssues, verifierReasons, type VerifierInput } from "@/lib/app/ai/verifier";
import { jobPrepVerifierInput } from "@/lib/app/ai/verifier-input";
import { INJECTION_RE } from "@/lib/cv/validate";
import { noticeAiFailed } from "@/lib/app/ai/failure-notice";
import { aiCreditState, creditsView, type AiCreditsView, type CreditEnt } from "@/lib/app/ai/quota";
import { chargeCredits, SPEND_KIND } from "@/lib/app/ai/credits";
import { redactPII } from "@/lib/cv/pii";
import { aiPaused, aiRequestsPaused, noteCodexWorker, recordAiUsage, type AiUsageKind, type WorkerUsage } from "@/lib/app/ai/cost";
import { claimOpen, freeRetryAfter, itemProviders, leaseExpiry, LEGACY_OFFER, MAX_FREE_RETRIES, type ClaimOffer } from "@/lib/app/ai/routing";
import { queuedJobPrepIds } from "@/lib/app/ai/claim-query";
import type { AiProvider } from "./core";
import { changeReview } from "@/lib/app/ai/decisions";
import { confirmFlagIn, flagViews, notVerifiedIn } from "@/lib/app/ai/flags";
import { createSourceIds, hasVisibleCv } from "@/lib/app/ai/create-source";
import { findPII } from "@/lib/cv/pii";

/**
 * "Prepare CV and message with AI" (audit 2026-11-25 step 4). The request is stored first (it holds the person's allowance), then
 * run right away by the API worker; a cron picks up anything left queued (no key yet, rate limit, restart). Nothing runs while
 * the switch `job_prep_enabled` is off.
 */
const asDate = (ymd: string) => new Date(`${ymd}T00:00:00Z`);
/**
 * R2-I2 · in-app executor lease: longer than the worst-case call (timeout × attempts, 12 min) plus a margin, and extended
 * right before the call. Switching `ai_executor` never runs an item twice: either side only takes RUNNING items whose lease
 * has expired, and a lease outlives any call in flight.
 */
export const LEASE_MS = IN_APP_WORST_CALL_MS + 3 * 60_000;
const JOB_TEXT_MAX = 12_000;

export type JobPrepError = "disabled" | "paused" | "quota" | "not_found" | "not_eligible" | "contact_in_text" | "no_profile" | "invalid" | "consent" | "no_cv";

const asConfirmed = (v: unknown): GapFact[] =>
  Array.isArray(v)
    ? v.filter((x) => !!x && typeof x.requirement === "string" && typeof x.where === "string").map((x) => ({ requirement: x.requirement as string, where: x.where as string, kind: gapKindOf(x.kind) }))
    : [];
const gapsOf = (report: unknown): { requirement: string; why: string; question: string; kind: GapKind }[] => {
  const g = (report as { gaps?: unknown } | null)?.gaps;
  return Array.isArray(g)
    ? g.filter((x) => !!x && typeof x.requirement === "string").map((x) => ({ requirement: x.requirement as string, why: String(x.why ?? ""), question: String(x.question ?? ""), kind: gapKindOf(x.kind) }))
    : [];
};

/**
 * Allowance for the panel and the shell, in CREDITS (2026-12-13). `limit`/`left`/`extra` keep their names for older UI but are
 * credit numbers now (limit = the plan allowance of the period, left = plan + extra credits left). `credits` and `costs` let
 * the UI say "Tens X créditos · esta preparação usa 3".
 */
export async function jobPrepUsage(accountId: string, ent: Entitlement, now: Date): Promise<{
  limit: number; left: number; extra: number; used: number; trial: boolean;
  credits: Pick<AiCreditsView, "left" | "limit" | "period" | "resetsOn">; costs: AiCreditsView["costs"];
}> {
  const v = creditsView(await aiCreditState(accountId, ent, now));
  return { limit: v.limit, left: v.left, extra: v.extra, used: v.used, trial: ent.trialLimited, credits: { left: v.left, limit: v.limit, period: v.period, resetsOn: v.resetsOn }, costs: v.costs };
}

/**
 * @deprecated 2026-12-13: extra (pack/reward) AI credits left, in CREDITS, for a Pro account (`aiCreditState(...).extra`).
 * Kept for older callers and tests.
 */
export async function extraPrepCredits(accountId: string, db: Pick<Prisma.TransactionClient, "proCredit" | "jobPrep" | "aiCvRequest" | "proGrant" | "billingState" | "aviSearch"> = appDb(), ent: CreditEnt = { paid: true, trialLimited: false }): Promise<number> {
  return (await aiCreditState(accountId, ent, new Date(), db)).extra;
}

type JobSource = { title: string; company: string; text: string; tech: boolean; externalUrl: string | null; elig: ReturnType<typeof canApply> | null };

/** The role as the worker reads it, plus the eligibility the list shows (the server re-checks it). */
export async function jobSource(jobRef: string, locale: string, early: boolean, profile: { country: string | null; workAuth: unknown; languages: unknown } | null): Promise<JobSource | null> {
  // APP-549 · Worldwide hybrid / on-site role: the office place is not an eligibility list, so no ad-based verdict here
  // (the list's eligibility comes from the wizard answers).
  const world = parseWorldRowSlug(jobRef);
  if (world) {
    const w = await getWorldRole(world);
    if (!w || w.closedAt || w.techSlug) return null;
    return {
      title: w.title, company: w.company, tech: true, externalUrl: w.applyUrl || w.url,
      text: `${w.title} · ${w.company} · ${w.location}\n\n${techTextToMarkdown(w.description)}`.slice(0, JOB_TEXT_MAX),
      elig: null,
    };
  }
  const tech = parseTechRowSlug(jobRef);
  if (tech) {
    const t = await getTechJob(tech);
    if (!t || t.closedAt) return null;
    const location = techLocation(countryList(t.countries));
    return {
      title: t.title, company: t.company, tech: true, externalUrl: t.url,
      text: `${t.title} · ${t.company} · ${location || t.location}\n\n${techTextToMarkdown(t.description)}`.slice(0, JOB_TEXT_MAX),
      elig: profile ? canApply({ location, remote: true, languages: [], meta: null }, profile, { platform: false }) : null,
    };
  }
  const slug = entrySlug(jobRef);
  const j = slug ? await getJobBySlug(slug, locale) : null;
  if (!j || !j.active || (j.earlyUntil && !early)) return null;
  const en = j.translations.find((t) => t.locale === "en");
  const tr = j.translation ?? en;
  return {
    title: tr?.title ?? j.slug, company: j.company, tech: false, externalUrl: null,
    text: `${tr?.title ?? j.slug} · ${j.company} · ${j.location}\n\n${tr?.description ?? ""}`.slice(0, JOB_TEXT_MAX),
    elig: profile ? canApply(j, profile) : null,
  };
}

async function lockAccount(tx: Prisma.TransactionClient, accountId: string) {
  if (usingAppPostgres()) await tx.$queryRaw`SELECT id FROM "AcademyLearner" WHERE id = ${accountId} FOR UPDATE`;
  else await tx.$queryRaw`SELECT id FROM AcademyLearner WHERE id = ${accountId} FOR UPDATE`;
}

/**
 * Stores one request. The same role asked again (and not failed) returns the existing preparation and costs nothing. The account
 * row is locked so two clicks cannot both pass the allowance.
 */
export async function requestJobPrep(
  account: { id: string; locale: string },
  ent: Entitlement,
  input: {
    jobRef: string;
    versionId?: string | null;
    note?: string | null;
    kind?: JobPrepKind;
    /** APP-557 (A7): the language of the CV and the message (en | pt | es | fr | de | it); default the CV's own. */
    language?: string | null;
    /** APP-556 M7: only the message's language (en | pt | es); `language` wins when both are given. */
    messageLanguage?: string | null;
    /** APP-557 (A3): "Gerar de novo com isto" — a new CV + message from this ready preparation with its confirmed answers. */
    regenerateFrom?: string | null;
    /** "Partir de: O meu perfil" picked by hand: a new base CV from the profile, even when the person has versions. */
    fromProfile?: boolean;
    /**
     * Part 2 (prep_letters, Pedro 16/12): the cover letter AND the message for 1 credit. Stored as a MESSAGE row (it pays)
     * plus a LETTER row linked to it (`pairOf`, costs nothing). Only with kind MESSAGE.
     */
    pair?: boolean;
    /** Part 2: the AI-tailored CV per job is off (switch on) — a FULL request is refused, a regeneration of one too. */
    noTailoredCv?: boolean;
  },
  now: Date,
): Promise<{ ok: true; id: string; existing: boolean; letterId?: string } | { ok: false; error: JobPrepError }> {
  let kind = prepKind(input.kind);
  if (input.noTailoredCv && kind === "FULL") return { ok: false, error: "invalid" };
  if (input.pair && kind !== "MESSAGE") return { ok: false, error: "invalid" };
  const settings = await getAppSettings();
  if (!settings.jobPrepEnabled) return { ok: false, error: "disabled" };
  // APP-559: the monthly AI cap is reached (and, R2-m3, this account's consent cannot go to a running Codex worker) → refuse
  // before anything is stored.
  const consentRow = await appDb().academyLearner.findUnique({ where: { id: account.id }, select: { jobPrepConsentAt: true, jobPrepConsentVersion: true } });
  if (await aiRequestsPaused(now, requestProviders(consentRow, settings.aiCodexConsent))) return { ok: false, error: "paused" };
  const l = appLocale(account.locale);
  if (input.language != null && !isCvDocLocale(input.language)) return { ok: false, error: "invalid" };
  // A3: a new run from a ready preparation keeps its CV, language and note, and adds the facts the person confirmed.
  const from = input.regenerateFrom ? await appDb().jobPrep.findFirst({ where: { id: input.regenerateFrom, accountId: account.id, jobRef: input.jobRef, status: "READY", OR: [{ kind: null }, { kind: "MESSAGE" }] } }) : null;
  if (input.regenerateFrom && !from) return { ok: false, error: "invalid" };
  const confirmed = from ? confirmedFacts(cleanGapAnswers(from.gapAnswers, gapsOf(from.report)), gapsOf(from.report)) : [];
  if (from && !confirmed.length) return { ok: false, error: "invalid" };
  if (from) input = { ...input, versionId: from.versionId, kind: prepKind(from.kind), note: input.note ?? from.note, language: input.language ?? from.language, messageLanguage: input.messageLanguage ?? from.messageLocale };
  // Part 2: "Gerar de novo com isto" on an old CV + message keeps the person's CV and writes only the message again.
  if (from && input.noTailoredCv && prepKind(input.kind) === "FULL") input = { ...input, kind: "MESSAGE" };
  kind = prepKind(input.kind);
  if (input.noTailoredCv && kind === "FULL") return { ok: false, error: "invalid" };
  const note = (input.note ?? "").trim().slice(0, NOTE_MAX_CHARS) || null;
  // APP-558 (A5): no CV yet (no visible version, no uploaded file) → the preparation waits for one ("Carregar CV" / "Criar o meu CV").
  if (!input.versionId && !(await hasVisibleCv(account.id))) return { ok: false, error: "no_cv" };
  // APP-556 B2 (round 2): contact data in the note is removed when the item is built (itemFor), never refused.
  // APP-557: confirmed gap facts were checked one by one when saved; checked again here (same PII function).
  const owner = await appDb().academyLearner.findUnique({ where: { id: account.id }, select: { name: true } });
  if (confirmed.some((c) => gapPii(`${c.requirement} ${c.where}`, c.kind ?? "experience", [owner?.name]))) return { ok: false, error: "contact_in_text" };
  const profile = await appDb().proProfile.findUnique({ where: { accountId: account.id }, select: { country: true, workAuth: true, languages: true } });
  const job = await jobSource(input.jobRef, l, ent.paid, profile);
  if (!job) return { ok: false, error: "not_found" };
  if (job.elig?.status === "no") return { ok: false, error: "not_eligible" };

  // Source CV: the version the person picked, else the newest reviewable one, else a new base version from the profile.
  // APP-552 · message only: any of the person's versions (also one prepared for another role), never rewritten; it is required.
  // APP-556 · a cover letter is the same: the person's own CV, never rewritten.
  // Part 2 · letter + message may start from "O meu perfil" (a new base CV), like the old full preparation; the CV is never rewritten.
  const ownCv = keepsCv(kind) && !input.pair;
  if (ownCv && !input.versionId) return { ok: false, error: "invalid" };
  const sources = ownCv ? {} : { source: { in: REVIEWABLE_SOURCES } };
  let version = input.versionId
    ? await appDb().cvVersion.findFirst({ where: { id: input.versionId, accountId: account.id, ...sources } })
    : input.fromProfile && !ownCv
      ? null
      : await appDb().cvVersion.findFirst({ where: { accountId: account.id, source: { in: REVIEWABLE_SOURCES }, id: { notIn: [...(await createSourceIds(account.id))] } }, orderBy: { updatedAt: "desc" } });
  if (input.versionId && !version) return { ok: false, error: "invalid" };
  if (!version) {
    const base = await buildBaseDoc(account.id, l);
    if (!base.experience.length && !base.summary) return { ok: false, error: "no_profile" };
    version = await appDb().cvVersion.create({ data: { accountId: account.id, label: "CV", source: "BASE", locale: l, doc: base as unknown as Prisma.InputJsonValue } });
  }
  const parsed = cvDocSchema.safeParse(version.doc);
  if (!parsed.success) return { ok: false, error: "invalid" };

  const weekOf = asDate(quotaWeek(now));
  return appDb().$transaction(async (tx) => {
    await lockAccount(tx, account.id);
    // A cover letter is its own request: it does not reuse (nor block) the CV + message of the same role.
    const sameFamily = kind === "LETTER" ? { kind: "LETTER" } : { OR: [{ kind: null }, { kind: "MESSAGE" }] };
    const existing = await tx.jobPrep.findFirst({ where: { accountId: account.id, jobRef: input.jobRef, status: { in: JOB_PREP_COUNTED }, ...sameFamily }, orderBy: { createdAt: "desc" } });
    // A3: "Gerar de novo com isto" is a new run on purpose (it spends 1, said before); a second click while one runs reuses it.
    if (existing && (!from || existing.id !== from.id)) {
      // Part 2 · "carta e mensagem" when the message already exists: only the letter is new, and it costs 1 like a letter alone.
      if (input.pair && !(await tx.jobPrep.findFirst({ where: { accountId: account.id, jobRef: input.jobRef, kind: "LETTER", status: { in: JOB_PREP_COUNTED } }, select: { id: true } }))) {
        const c = chargeCredits(await aiCreditState(account.id, ent, now, tx), prepCredits("LETTER"));
        if (!c.ok) return { ok: false as const, error: "quota" as const };
        const letter = await tx.jobPrep.create({
          data: { accountId: account.id, jobRef: input.jobRef, jobTitle: existing.jobTitle, company: existing.company, versionId: existing.versionId, note, status: "QUEUED", kind: "LETTER", weekOf, applicationId: existing.applicationId, language: existing.language, messageLocale: messageLocaleOf(input.messageLanguage) ?? existing.messageLocale },
        });
        if (c.fromExtra > 0) await tx.proCredit.create({ data: { accountId: account.id, kind: SPEND_KIND, qty: -c.fromExtra, ref: letter.id } });
        return { ok: true as const, id: existing.id, existing: true, letterId: letter.id };
      }
      return { ok: true as const, id: existing.id, existing: true };
    }
    // Funnel audit 2026-12-11: the questions of a preparation only exist after its analysis, so the FIRST run with their answers
    // is free (not counted, no credit). A run from an earlier regeneration, or any run without answers, is paid as before.
    const freeRegen = !!from && from.confirmed == null && !from.freeRegen;
    // 2026-12-13 · credits: full 3, message 1, letter 1; plan credits first, then extras; refused when left < cost.
    const charge = freeRegen ? { ok: true, fromPlan: 0, fromExtra: 0 } : chargeCredits(await aiCreditState(account.id, ent, now, tx), prepCredits(kind));
    if (!charge.ok) return { ok: false as const, error: "quota" as const };

    // The role goes on the board as Saved right away, so the person finds it there while it is being prepared.
    let app = await tx.proApplication.findFirst({ where: { accountId: account.id, jobSlug: input.jobRef }, orderBy: { createdAt: "asc" } });
    if (!app) {
      app = await tx.proApplication.create({
        data: { accountId: account.id, jobSlug: input.jobRef, externalUrl: job.externalUrl, title: job.title.slice(0, 200), company: job.company.slice(0, 120), status: "SAVED", source: "SITE" },
      });
      await tx.proApplicationEvent.create({ data: { applicationId: app.id, from: null, to: "SAVED" } });
    }
    const row = await tx.jobPrep.create({
      data: {
        accountId: account.id, jobRef: input.jobRef, jobTitle: job.title.slice(0, 300), company: job.company.slice(0, 160), versionId: version!.id, note, status: "QUEUED", kind: kind === "FULL" ? null : kind, weekOf, applicationId: app.id,
        language: isCvDocLocale(input.language) ? input.language : null,
        messageLocale: messageLocaleOf(input.messageLanguage),
        ...(confirmed.length ? { confirmed: confirmed as unknown as Prisma.InputJsonValue } : {}),
        ...(freeRegen ? { freeRegen: true } : {}),
      },
    });
    // Past the plan credits, the rest comes from extras (packs/rewards): logged as AI_CREDIT -n with the preparation id, given
    // back while the preparation is FAILED (see src/lib/app/ai/credits.ts).
    if (charge.fromExtra > 0) await tx.proCredit.create({ data: { accountId: account.id, kind: SPEND_KIND, qty: -charge.fromExtra, ref: row.id } });
    const letterId = input.pair ? await pairLetter(tx, row) : undefined;
    return { ok: true as const, id: row.id, existing: false, letterId };
  });
}

/**
 * Part 2 · the letter half of a "letter + message" request. With `pairOf` it costs nothing (the message paid the 1 credit).
 * A letter already asked for this role (and not failed) is kept as it is.
 */
async function pairLetter(tx: Prisma.TransactionClient, msg: { id: string; accountId: string; jobRef: string; jobTitle: string; company: string; versionId: string; note: string | null; weekOf: Date; applicationId: string | null; language: string | null; messageLocale: string | null }): Promise<string> {
  const has = await tx.jobPrep.findFirst({ where: { accountId: msg.accountId, jobRef: msg.jobRef, kind: "LETTER", status: { in: JOB_PREP_COUNTED } }, orderBy: { createdAt: "desc" }, select: { id: true } });
  if (has) return has.id;
  const row = await tx.jobPrep.create({
    data: {
      accountId: msg.accountId, jobRef: msg.jobRef, jobTitle: msg.jobTitle, company: msg.company, versionId: msg.versionId, note: msg.note, status: "QUEUED", kind: "LETTER",
      weekOf: msg.weekOf, applicationId: msg.applicationId, language: msg.language, messageLocale: msg.messageLocale, pairOf: msg.id,
    },
  });
  return row.id;
}

/** Rules the executor follows (moved to core.ts in APP-560 so the eval harness can read them without the database). */
export { JOB_PREP_RULES } from "./core";

export type JobPrepItem = {
  id: string;
  /** APP-552: "message" = only the message; APP-556: "letter" = a full cover letter. The CV comes back unchanged and is never stored. */
  mode: "full" | "message" | "letter";
  docLanguage: string;
  messageLanguage: string;
  note: string | null;
  /** APP-557 (A3) · facts the person confirmed for earlier gaps; may be used, never extended (checked again on the server). */
  confirmed?: GapFact[];
  /** The app language: gap questions are written in it whatever the language of the ad or the CV. */
  uiLanguage?: string;
  job: { title: string; company: string; text: string };
  cv: Pick<CvDoc, "headline" | "summary" | "skills" | "experience" | "education" | "languages" | "certifications">;
  instructions: { rules: string[]; output: string };
  /** R3-I2 · issued at claim; sent back with every usage report (idempotency key = token + call index). */
  claimToken: string;
  /** Codex provider · who may run this item (consent ∩ what the worker offers ∩ the € cap), Codex first. */
  providers?: AiProvider[];
};
const OUTPUT_SHAPE = '{"headline":string,"summary":string,"skills":string[],"bullets":string[][],"message":string,"notes":string[],"gaps":[{"requirement":string,"why":string,"question":string,"kind":"experience"|"yesno"|"availability"|"link"}],"injectionSuspected":boolean}';
const MODE: Record<JobPrepKind, JobPrepItem["mode"]> = { FULL: "full", MESSAGE: "message", LETTER: "letter" };
/** AiUsage kind of a preparation row. */
export const usageKind = (k: string | null): AiUsageKind => (prepKind(k) === "FULL" ? "JOB_PREP" : (prepKind(k) as "MESSAGE" | "LETTER"));
const ROUTINE_LEASE_MS = 30 * 60_000;

type PrepRow = NonNullable<Awaited<ReturnType<ReturnType<typeof appDb>["jobPrep"]["findUnique"]>>>;

/** Loads what the executor needs for one claimed row, or fails the row (plan gone, CV with contacts, role closed). */
async function itemFor(row: PrepRow, now: Date, codexOn = false): Promise<{ item: JobPrepItem; source: CvDoc; jobText: string } | null> {
  const fail = (error: string) => appDb().jobPrep.update({ where: { id: row.id }, data: { status: "FAILED", error, leaseUntil: null, finishedAt: new Date() } }).then(() => noticeAiFailed("JOB_PREP", row.id));
  const acc = await appDb().academyLearner.findUnique({ where: { id: row.accountId } });
  // Same entitlement as the request (Onda B: a free account's one free preparation reads as paid). The plain getEntitlement
  // here failed every free-plan preparation with plan_changed (2026-12-14).
  // CV-first wizard (16/12): the system guest account holds offered messages; it has no plan of its own (the limits are the
  // offer's: device, IP, daily cap, checked when it was made).
  const guest = acc?.email === GUEST_OFFER_EMAIL;
  if (!acc || acc.deletedAt || (!guest && !(await prepEntFor(acc, getEntitlement(acc, now))).paid)) return void (await fail("plan_changed")), null;
  // APP-552: nothing goes to the AI provider without the account's stored consent (withdrawn or unknown text → stops here).
  // Codex provider: the older Anthropic-only text still allows the Claude API (consentProviders; the claim narrows it).
  if (!consentProviders(acc, codexOn).length) return void (await fail("no_consent")), null;
  const src = await appDb().cvVersion.findFirst({ where: { id: row.versionId, accountId: row.accountId } });
  const parsed = src ? cvDocSchema.safeParse(src.doc) : null;
  const source = parsed?.success ? (parsed.data as CvDoc) : null;
  if (!src || !source) return void (await fail("source_deleted")), null;
  // APP-556 B2 (round 2): contact data and the account's name are removed from the CV and the note, never refused.
  const forAgent = docForAgent(source, [acc.name]);
  const note = row.note ? redactPII(row.note, { names: [acc.name] }) || null : null;
  // R3-M4 · how many contact details were removed from what goes to the AI (shown to the person and in admin).
  const redactions = redactionsIn({ ...source, links: [] }, [acc.name]) + (row.note ? redactionsIn(row.note, [acc.name]) : 0);
  if (redactions !== (row.redactions ?? 0)) await appDb().jobPrep.update({ where: { id: row.id }, data: { redactions } }).catch(() => undefined);
  const job = await jobSource(row.jobRef, appLocale(acc.locale), true, null);
  if (!job) return void (await fail("job_closed")), null;
  const { headline, summary, skills, experience, education, languages, certifications } = forAgent;
  return {
    source,
    jobText: job.text,
    item: {
      // APP-557 (A7): the language the person chose for this role (CV + message), else the CV's own; the message alone
      // may have its own language (APP-556 M7), else the account's.
      id: row.id, mode: MODE[prepKind(row.kind)], docLanguage: row.language ?? src.locale, messageLanguage: row.language ?? messageLocaleOf(row.messageLocale) ?? appLocale(acc.locale), uiLanguage: appLocale(acc.locale), note,
      ...(asConfirmed(row.confirmed).length ? { confirmed: asConfirmed(row.confirmed) } : {}),
      job: { title: job.title, company: job.company, text: job.text },
      cv: { headline, summary, skills, experience, education, languages, certifications },
      instructions: { rules: JOB_PREP_RULES, output: OUTPUT_SHAPE },
      claimToken: issueClaimToken("JOB_PREP", row.id, now),
    },
  };
}

/**
 * Routine executor: up to `limit` queued requests, leased for 30 minutes. Expired leases go back to the queue.
 * Codex provider: `offer` is what the worker can run now (routing.ts); every item carries its allowed providers, and an
 * item no offered provider may run stays queued (not leased, nothing counted).
 */
export async function claimJobPreps(limit: number, now = new Date(), offer: ClaimOffer = LEGACY_OFFER): Promise<JobPrepItem[]> {
  const settings = await getAppSettings();
  if (!settings.jobPrepEnabled) return [];
  // APP-559 I3: in "app" mode the web host runs job preparations itself; the worker gets none (never both).
  if (settings.aiExecutor === "app") return [];
  if (offer.providers.includes("codex")) await noteCodexWorker(now);
  // APP-559: monthly cap reached → only Codex may run (a Claude-only worker gets nothing; queued items wait).
  const capped = await aiPaused(now);
  if (!claimOpen(offer, capped)) return [];
  const expired = await appDb().jobPrep.findMany({ where: { status: "RUNNING", leaseUntil: { lt: now } } });
  for (const e of expired) {
    // A lost lease is the worker's own failure (crash, restart). R4-L2 · free (with back-off) only for an item a
    // provider-aware worker claimed; an old worker's item behaves exactly as in production.
    const what = leaseExpiry(e, MAX_ATTEMPTS, e.providerAware ? await paidUsageInClaim("JOB_PREP", e.id, e.claimedAt) : false);
    await appDb().jobPrep.updateMany({
      where: { id: e.id, status: "RUNNING", leaseUntil: e.leaseUntil },
      data:
        what === "free"
          ? { status: "QUEUED", freeRetries: { increment: 1 }, leaseUntil: null, retryAfter: freeRetryAfter(now, e.freeRetries ?? 0) }
          : what === "fail" ? { status: "FAILED", error: "lease expired too many times", leaseUntil: null, finishedAt: now } : { status: "QUEUED", attempts: { increment: 1 }, leaseUntil: null },
    });
    if (what === "fail") await noticeAiFailed("JOB_PREP", e.id);
  }
  const want = Math.min(Math.max(limit, 1), 5);
  const out: JobPrepItem[] = [];
  const codexOn = settings.aiCodexConsent;
  // R2-m2 · the scan is filtered in SQL by the account's consent (claim-query.ts): items the offer cannot run are never read,
  // so nothing starves behind them. R2-m1 · items in a free-retry back-off are not returned either.
  const ids = await queuedJobPrepIds({ offer, capped, codexOn, now, take: Math.max(want * 3, 10) });
  const rows = ids.length ? await appDb().jobPrep.findMany({ where: { id: { in: ids }, status: "QUEUED" }, orderBy: [{ createdAt: "asc" }, { id: "asc" }] }) : [];
  for (const r of rows) {
    if (out.length >= want) break;
    // Re-checked in code: the consent may have changed since the scan.
    const acc = await appDb().academyLearner.findUnique({ where: { id: r.accountId }, select: { jobPrepConsentAt: true, jobPrepConsentVersion: true } });
    const consent = consentProviders(acc, codexOn);
    // No consent at all: leased and failed by itemFor ("no_consent"), as before. Otherwise skipped when nobody may run it.
    const providers = consent.length ? itemProviders(consent, offer, capped) : [];
    if (consent.length && !providers.length) continue;
    const got = await appDb().jobPrep.updateMany({ where: { id: r.id, status: "QUEUED" }, data: { status: "RUNNING", claimedAt: now, providerAware: offer.aware === true, leaseUntil: new Date(now.getTime() + ROUTINE_LEASE_MS) } });
    if (!got.count) continue;
    const loaded = await itemFor(r, now, codexOn);
    if (loaded) out.push({ ...loaded.item, providers });
  }
  return out;
}

/**
 * Round 9 (owner decision A) · the deterministic checks only, with no change to the item: the worker calls this before
 * spending on the verifier. 409 when the item is not leased, 410 when its source is gone, 422 with the issues, or 200 with
 * the verifier's input.
 */
export async function precheckJobPrepResult(id: string, raw: unknown): Promise<{ ok: boolean; status: number; issues?: string[]; reasons?: string[]; verifierInput?: VerifierInput }> {
  const row = await appDb().jobPrep.findUnique({ where: { id } });
  if (!row || row.status !== "RUNNING") return { ok: false, status: 409 };
  const acc = await appDb().academyLearner.findUnique({ where: { id: row.accountId } });
  const src = await appDb().cvVersion.findFirst({ where: { id: row.versionId, accountId: row.accountId } });
  const parsed = src ? cvDocSchema.safeParse(src.doc) : null;
  const job = acc ? await jobSource(row.jobRef, appLocale(acc.locale), true, null) : null;
  if (!acc || !src || !parsed?.success || !job) return { ok: false, status: 410 };
  const source = { ...docForAgent(parsed.data as CvDoc, [acc.name]), links: (parsed.data as CvDoc).links };
  const kind = prepKind(row.kind);
  const messageOnly = keepsCv(kind);
  const allowNames = (acc.name ?? "").split(/\s+/).filter((p) => p.length >= 2);
  const { aiSoftFlagsMode } = await getAppSettings();
  const v = validateJobPrep(raw, source, job.text, { messageOnly, letter: kind === "LETTER", allowNames, softFlags: aiSoftFlagsMode });
  if (!v.ok) return { ok: false, status: 422, issues: v.issues, ...(v.problems?.length ? { reasons: schemaProblemReasons(v.problems) } : {}) };
  const note = row.note ? redactPII(row.note, { names: [acc.name] }) || null : null;
  return { ok: true, status: 200, verifierInput: jobPrepVerifierInput(source, job.text, raw, messageOnly, note) };
}

/**
 * Validates and delivers one answer (routine or API): a new CV version (the source is never touched), the message on the
 * application, the bell and an e-mail. An invalid answer goes back to the queue (3 tries, never charged to the person).
 */
export async function storeJobPrepResult(
  id: string,
  raw: unknown,
  now = new Date(),
  usage?: { model: string; inputTokens: number; outputTokens: number },
  /** Round 9 · the verifier's verdict sent by the worker (undefined: older executor or in-app). */
  verification?: unknown,
): Promise<{ ok: boolean; status: number; issues?: string[]; retry?: boolean; reasons?: string[] }> {
  const row = await appDb().jobPrep.findUnique({ where: { id } });
  if (!row || row.status !== "RUNNING") return { ok: false, status: 409 };
  // Cost is recorded by the caller in AiUsage BEFORE this runs (route: recordWorkerUsage; in-app: runJobPrep), so a 409/410
  // never loses it. These columns are only the item's running totals.
  const tokens = usage ? { model: usage.model, inputTokens: (row.inputTokens ?? 0) + usage.inputTokens, outputTokens: (row.outputTokens ?? 0) + usage.outputTokens } : {};
  const back = async (error: string, failNow = false) => {
    const failed = failNow || row.attempts + 1 >= MAX_ATTEMPTS;
    // APP-556: a rejected answer keeps its lease (10 more minutes) so the worker can ask again at once with the reasons;
    // attempts still count, so the third rejection fails the item (never charged to the person).
    await appDb().jobPrep.update({
      where: { id },
      data: failed
        ? { status: "FAILED", attempts: { increment: 1 }, leaseUntil: null, error: error.slice(0, 500), finishedAt: new Date(), ...tokens }
        : { status: "RUNNING", attempts: { increment: 1 }, leaseUntil: new Date(now.getTime() + 10 * 60_000), error: error.slice(0, 500), ...tokens },
    });
    if (failed) await noticeAiFailed("JOB_PREP", id);
    return !failed;
  };
  const acc = await appDb().academyLearner.findUnique({ where: { id: row.accountId } });
  const src = await appDb().cvVersion.findFirst({ where: { id: row.versionId, accountId: row.accountId } });
  const parsed = src ? cvDocSchema.safeParse(src.doc) : null;
  const job = acc ? await jobSource(row.jobRef, appLocale(acc.locale), true, null) : null;
  if (!acc || !src || !parsed?.success || !job) {
    await back("source_gone", true);
    return { ok: false, status: 410 };
  }
  // Checked against what the model saw: the CV with contact data removed (round 2).
  // (links were never sent and are kept from the person's version).
  const source = { ...docForAgent(parsed.data as CvDoc, [acc.name]), links: (parsed.data as CvDoc).links };
  const kind = prepKind(row.kind);
  const messageOnly = keepsCv(kind);
  const docLocale = row.language ?? src.locale;
  // R7-M1 · the person's own name (first and last) is always fine in the sign-off; R7-I4 · soft flags mode.
  const allowNames = (acc.name ?? "").split(/\s+/).filter((p) => p.length >= 2);
  const { aiSoftFlagsMode } = await getAppSettings();
  const v = validateJobPrep(raw, source, job.text, { messageOnly, letter: kind === "LETTER", translate: !messageOnly && docLocale !== src.locale, facts: asConfirmed(row.confirmed), allowNames, softFlags: aiSoftFlagsMode });
  if (!v.ok) {
    // Round 9 (owner decision B): a suspected injection no longer rejects by itself; only the fact checks do.
    // F0.2 · a schema failure says WHICH field broke WHICH rule (no text): in the stored error, the log and the next attempt's reasons.
    const detail = v.problems?.length ? ` [${v.problems.join(" ")}]` : "";
    console.warn(JSON.stringify({ evt: "job_prep_rejected", id, kind: row.kind ?? "FULL", attempt: row.attempts + 1, issues: v.issues, problems: v.problems ?? [] }));
    const retry = await back(`invalid: ${v.issues.join(",")}${detail}`);
    return { ok: false, status: 422, issues: v.issues, retry, ...(v.problems?.length ? { reasons: schemaProblemReasons(v.problems) } : {}) };
  }

  // Round 9 (owner decision A) · the verifier's verdict: HARD categories reject (an attempt, with its reasons); "other" and
  // an outage become soft flags; nothing blocks on a verifier outage.
  const verdict = applyVerification(verification);
  if (verdict.reject.length) {
    const issues = verifierIssues(verdict.reject);
    const retry = await back(`verifier: ${verifierReasons(verdict.reject).join(" | ")}`.slice(0, 500));
    return { ok: false, status: 422, issues, reasons: verifierReasons(verdict.reject), retry };
  }
  const allFlags = [...v.flags, ...verdict.flags];
  // Round 9 (owner decision B) · injection = monitoring: stored with the item (hash only) and a rate-limited owner alert.
  const injectionRec = v.injection ? { suspected: true as const, hash: snippetHash(injectionSnippet(String((raw as { message?: unknown })?.message ?? ""), (l) => INJECTION_RE.test(l))), source: "rules" as const } : null;
  if (injectionRec) await alertInjection("JOB_PREP", id, injectionRec, now);
  const ctx = messageOnly ? null : await loadScoreCtx(row.accountId);
  const score = !ctx ? null : safeScore(v.cv, { name: acc.name || undefined, email: acc.email }, docLocale, ctx);
  await appDb().$transaction(async (tx) => {
    // APP-552 · message only: no new version; the result points at the person's own CV, untouched.
    const version = messageOnly
      ? { id: src.id }
      : await tx.cvVersion.create({
          data: {
            accountId: row.accountId, label: `${row.jobTitle} · ${row.company}`.slice(0, 80), source: "AI_JOB", jobId: row.jobRef, locale: docLocale,
            doc: v.cv as unknown as Prisma.InputJsonValue, template: src.template, score, scoreAt: score === null ? null : now, parentId: src.id,
            // APP-557: the AI's version as it came, so declining a change can rebuild `doc` and accepting it again restores it.
            aiDoc: v.cv as unknown as Prisma.InputJsonValue,
          },
        });
    await tx.jobPrep.update({
      where: { id },
      data: { status: "READY", resultVersionId: version.id, message: v.message, report: { notes: v.notes, gaps: v.gaps, changes: v.changes, flags: allFlags, ...(v.answers ? { answers: v.answers } : {}), ...(injectionRec ? { injection: injectionRec } : {}) } as unknown as Prisma.InputJsonValue, error: null, leaseUntil: null, finishedAt: new Date(), ...tokens },
    });
    // A cover letter stays on its own row: the application keeps the short message (APP-552) and its CV.
    if (row.applicationId && kind !== "LETTER") {
      await tx.proApplication.updateMany({ where: { id: row.applicationId, accountId: row.accountId }, data: { cvVersionId: version.id, preparedMessage: v.message, preparedAt: new Date() } });
    }
  });

  // CV-first wizard: an offered message has no person to notify yet (the wizard polls it).
  if (acc.email === GUEST_OFFER_EMAIL) return { ok: true, status: 200 };
  const l = appLocale(acc.locale);
  const c = JOBPREP_COPY[l];
  const href = appPath(l, `/jobs?job=${encodeURIComponent(row.jobRef)}`);
  // APP-552: a message-only preparation says so (no "your CV is ready" when the CV was not touched).
  const said = kind === "LETTER" ? { ...c.ready, ...c.readyLetter } : messageOnly ? { ...c.ready, ...c.readyMessage } : c.ready;
  await notify(row.accountId, "JOB_PREP_READY", said.bell, { body: `${row.jobTitle} · ${row.company}`, href }).catch(() => undefined);
  const fill = (x: string) => x.replace("{title}", row.jobTitle).replace("{company}", row.company);
  const { html, text } = renderAppEmail({ locale: l, heading: said.heading, body: fill(said.body), button: { label: said.button, href: absoluteUrl(href) } });
  await sendTransactional({ to: acc.email, subject: fill(said.subject), html, text, tag: "job_prep_ready", locale: l }).catch(() => undefined);
  return { ok: true, status: 200 };
}

/**
 * In-app executor (APP-559 I3): runs only when the admin setting "Who runs AI job preparations" is "app" AND
 * ANTHROPIC_API_KEY is set on the web host. In the default "worker" mode it never runs, so the VPS worker and this path can
 * never both spend on the same request. Same monthly cap and same cost record as the worker. Safe to call twice: only one
 * run claims it.
 */
export async function inAppExecutorOn(): Promise<boolean> {
  const s = await getAppSettings();
  return s.jobPrepEnabled && s.aiExecutor === "app" && jobPrepConfigured();
}
export async function runJobPrep(id: string, now = new Date()): Promise<JobPrepStatus | "skipped"> {
  if (!(await inAppExecutorOn())) return "skipped";
  if (await aiPaused(now)) return "skipped";
  const claimed = await appDb().jobPrep.updateMany({
    where: { id, OR: [{ status: "QUEUED" }, { status: "RUNNING", leaseUntil: { lt: now } }] },
    data: { status: "RUNNING", claimedAt: now, providerAware: false, leaseUntil: new Date(now.getTime() + LEASE_MS) },
  });
  if (!claimed.count) return "skipped";
  const row = (await appDb().jobPrep.findUnique({ where: { id } }))!;
  const loaded = await itemFor(row, now);
  if (!loaded) return "FAILED";
  const { item } = loaded;
  // Heartbeat before the call, like the worker: any failure means another executor has it, so nothing is spent.
  const ext = await extendLease("JOB_PREP", id, new Date(), LEASE_MS);
  if (!ext.ok) return "skipped";
  const call = await callJobPrep({ doc: { ...loaded.source, ...item.cv } as CvDoc, docLanguage: item.docLanguage, messageLanguage: item.messageLanguage, uiLanguage: item.uiLanguage, job: item.job, note: item.note, mode: item.mode, answers: item.mode !== "full" && aviOn(await getAppSettings(), await appDb().academyLearner.findUnique({ where: { id: row.accountId }, select: { email: true } })) });
  // Cost first, whatever happens next (same rule as the worker's /usage call).
  const attempt = row.attempts + 1;
  const calls: WorkerUsage[] = call.calls.map((c, i) => ({ ...c, attempt, call: i, outcome: call.ok && i === call.calls.length - 1 ? "ok" : "error" }));
  await recordAiUsage({ kind: usageKind(row.kind), queue: "JOB_PREP", itemId: id, learnerId: row.accountId }, calls, now, item.claimToken);
  if (!call.ok) {
    const r = await failJobPrep(id, call.error, { retry: call.retry }, now);
    return r.state === "FAILED" ? "FAILED" : "QUEUED";
  }
  const r = await storeJobPrepResult(id, call.output, now);
  return r.ok ? "READY" : r.status === 422 ? "QUEUED" : "FAILED";
}

/** Cron (in-app mode only): requests left in the queue (a transient error, a restart). Oldest first, a few per call. */
export async function runQueuedJobPreps(now = new Date(), limit = 5) {
  const s = await getAppSettings();
  if (!s.jobPrepEnabled) return { ran: 0, note: "off" };
  if (s.aiExecutor !== "app") return { ran: 0, note: "worker" };
  if (!jobPrepConfigured()) return { ran: 0, note: "no_key" };
  const rows = await appDb().jobPrep.findMany({
    where: { OR: [{ status: "QUEUED", createdAt: { lt: new Date(now.getTime() - 30_000) } }, { status: "RUNNING", leaseUntil: { lt: now } }] },
    orderBy: { createdAt: "asc" }, take: limit, select: { id: true },
  });
  const results: Record<string, number> = {};
  for (const r of rows) {
    const st = await runJobPrep(r.id, now);
    results[st] = (results[st] ?? 0) + 1;
  }
  return { ran: rows.length, ...results };
}

/** The person's preparation for one role (newest), for the panel. */
export async function jobPrepFor(accountId: string, jobRef: string) {
  // The panel's CV + message (a cover letter is its own row, read by jobLetterFor).
  const row = await appDb().jobPrep.findFirst({ where: { accountId, jobRef, OR: [{ kind: null }, { kind: "MESSAGE" }] }, orderBy: { createdAt: "desc" } });
  if (!row) return null;
  const version = row.resultVersionId ? await appDb().cvVersion.findFirst({ where: { id: row.resultVersionId, accountId }, select: { id: true, doc: true, locale: true } }) : null;
  const doc = version ? (cvDocSchema.safeParse(version.doc).data as CvDoc | undefined) : undefined;
  const notes = Array.isArray((row.report as { notes?: unknown } | null)?.notes) ? ((row.report as { notes: string[] }).notes) : [];
  // 02/12 · the tailored CV's changes with their reasons (empty for older rows and for message/letter).
  const changes = Array.isArray((row.report as { changes?: unknown } | null)?.changes) ? ((row.report as { changes: CvChange[] }).changes) : [];
  return {
    id: row.id,
    status: row.status as JobPrepStatus,
    /** APP-552: FULL (CV + message) or MESSAGE (only the message, with the person's own CV). */
    kind: prepKind(row.kind),
    /** The CV the preparation started from (for MESSAGE, the CV the person applies with). */
    sourceVersionId: row.versionId,
    message: row.message,
    notes,
    changes,
    /** Avi agent · pre-written form answers (avi_agent on, letter/message calls of the in-app executor); null otherwise. */
    answers: prepAnswersSchema.safeParse((row.report as { answers?: unknown } | null)?.answers).data ?? null,
    /** Round 6 · SOFT facts to confirm: [{ text, reason: "unknown_name" | "unknown_org" }] (never a rejection). */
    /** APP-557 · names to confirm (worker soft flags) with the person's confirmations. */
    flags: flagViews("prep", (row.report as { flags?: unknown } | null)?.flags, row.confirmedFlags),
    /** The verifier could not check this text (Haiku error or no answer): a gentle "revê-o antes de usar" line. */
    notVerified: notVerifiedIn((row.report as { flags?: unknown } | null)?.flags),
    /** R3-M4 · contact details removed from the text sent to the AI ("Removemos N contactos do texto enviado à IA"). */
    redactions: row.redactions ?? 0,
    versionId: version?.id ?? null,
    cvText: doc && version ? docToText(doc, {}, undefined, CV_SECTION_LABELS[isCvDocLocale(version.locale) ? version.locale : "en"]) : null,
    createdAt: row.createdAt.toISOString(),
    /** APP-557 (A7): the language chosen for this role (null = the CV's own). */
    language: row.language,
    /** APP-557 (A3): what the ad asks for and the CV does not show, with the person's answers so far. */
    gaps: gapsOf(row.report),
    gapAnswers: cleanGapAnswers(row.gapAnswers, gapsOf(row.report)),
    /** Facts this run was asked with ("Gerar de novo com isto"). */
    confirmed: asConfirmed(row.confirmed),
    error: row.status === "FAILED" ? row.error : null,
    /** APP-557 (A2): the CV changes, one per field, with the person's accept/decline (FULL only). */
    review: row.status === "READY" && version && prepKind(row.kind) === "FULL" ? await changeReview(accountId, version.id) : null,
  };
}

/** APP-557 (A3) · stores the person's answers to a ready preparation's gaps (only known requirements, bounded text). */
export async function saveGapAnswers(accountId: string, prepId: string, raw: unknown): Promise<{ answers: GapAnswer[]; errors: Record<string, "contact_in_text" | "injection"> } | null> {
  const row = await appDb().jobPrep.findFirst({ where: { id: prepId, accountId, status: "READY" }, select: { id: true, report: true, gapAnswers: true } });
  if (!row) return null;
  const gaps = gapsOf(row.report);
  const sent = cleanGapAnswers(raw, gaps);
  // APP-556 B2 / QA M1: "where I used it" is free text that may go to the AI: the same PII check as every other field, answer
  // by answer. An answer with contact data is not stored (the previous one stays) and is reported on that answer only.
  const owner = await appDb().academyLearner.findUnique({ where: { id: accountId }, select: { name: true } });
  const errors: Record<string, "contact_in_text" | "injection"> = {};
  const kept = new Map(cleanGapAnswers(row.gapAnswers, gaps).map((a) => [a.requirement, a]));
  for (const a of sent) {
    if (a.where && gapPii(a.where, gaps.find((g) => g.requirement === a.requirement)?.kind ?? "experience", [owner?.name])) {
      errors[a.requirement] = "contact_in_text";
      continue;
    }
    // QA M2 + Lead (worker 3820406): an answer that carries instructions never becomes a fact (factsSource drops it), and
    // it is only monitored for the owner — never shown to the person as "injection".
    if (a.has && gapFactProblem({ requirement: a.requirement, where: a.where })) {
      await alertInjection("JOB_PREP", row.id, { suspected: true, hash: snippetHash(a.where), source: "rules" }).catch(() => undefined);
    }
    kept.set(a.requirement, a);
  }
  const answers = [...kept.values()];
  await appDb().jobPrep.update({ where: { id: row.id }, data: { gapAnswers: answers as unknown as Prisma.InputJsonValue } });
  return { answers, errors };
}

/** APP-557 (A4) · the person edited the short message (or the letter): kept on the preparation and on the application. */
export async function saveJobPrepMessage(accountId: string, prepId: string, text: string) {
  const row = await appDb().jobPrep.findFirst({ where: { id: prepId, accountId, status: "READY" }, select: { id: true, kind: true, applicationId: true } });
  if (!row) return false;
  const max = prepKind(row.kind) === "LETTER" ? LETTER_MAX_CHARS : MESSAGE_MAX_CHARS;
  const message = String(text ?? "").replace(/\r\n/g, "\n").trim().slice(0, max);
  if (!message) return false;
  await appDb().$transaction(async (tx) => {
    await tx.jobPrep.update({ where: { id: row.id }, data: { message } });
    if (row.applicationId && prepKind(row.kind) !== "LETTER") await tx.proApplication.updateMany({ where: { id: row.applicationId, accountId }, data: { preparedMessage: message } });
  });
  return true;
}

/** CV versions the person can start from (the newest first). */
export const prepSourceVersions = (accountId: string) =>
  createSourceIds(accountId).then((hidden) => appDb().cvVersion.findMany({ where: { accountId, source: { in: REVIEWABLE_SOURCES }, id: { notIn: [...hidden] } }, orderBy: { updatedAt: "desc" }, take: 20, select: { id: true, label: true } }));

/** Rows in the jobs list that have a preparation (any status but failed), for the "Prepared" filter and the dot. */
export async function preparedRefs(accountId: string) {
  const rows = await appDb().jobPrep.findMany({ where: { accountId, status: { in: JOB_PREP_COUNTED }, OR: [{ kind: null }, { kind: "MESSAGE" }] }, select: { jobRef: true, status: true, kind: true } });
  // APP-552 QA M6: a ready message-only preparation reads "READY_MESSAGE", so the list never says "CV + mensagem".
  return Object.fromEntries(rows.map((r) => [r.jobRef, r.status === "READY" && prepKind(r.kind) === "MESSAGE" ? "READY_MESSAGE" : (r.status as JobPrepStatus)])) as Record<string, JobPrepStatus | "READY_MESSAGE">;
}

/** APP-556 (A4) · the person's newest cover letter for one role, for the panel (UI in APP-557). */
export async function jobLetterFor(accountId: string, jobRef: string) {
  const row = await appDb().jobPrep.findFirst({ where: { accountId, jobRef, kind: "LETTER" }, orderBy: { createdAt: "desc" } });
  return row
    ? { id: row.id, status: row.status as JobPrepStatus, letter: row.message, language: row.language, error: row.status === "FAILED" ? row.error : null, redactions: row.redactions ?? 0, flags: flagViews("letter", (row.report as { flags?: unknown } | null)?.flags, row.confirmedFlags), notVerified: notVerifiedIn((row.report as { flags?: unknown } | null)?.flags), createdAt: row.createdAt.toISOString() }
    : null;
}

/**
 * APP-556 · the worker reports an attempt that produced no answer to submit: a refusal, output cut at max_tokens, no JSON,
 * an error from the provider. The SERVER keeps the attempt count (fix round 1, I5):
 * - `again` (the worker wants to ask once more now): attempts +1; under the limit the lease is kept 30 more minutes and the
 *   reply says `retry: true`; at the limit the item fails (`retry: false`);
 * - `retry` without `again`: back to the queue until the third attempt;
 * - neither: FAILED now. FAILED never counts against the person's allowance.
 */
export async function failJobPrep(id: string, reason: string, mode: { retry: boolean; again?: boolean; free?: boolean }, now = new Date()): Promise<{ ok: boolean; status: number; state?: JobPrepStatus; retry?: boolean; free?: boolean }> {
  const row = await appDb().jobPrep.findUnique({ where: { id } });
  if (!row || row.status !== "RUNNING") return { ok: false, status: 409 };
  // R4-L3 · a paid (non-Codex) call already made in this claim → the failure is not free (it counts as before).
  if (mode.free && (await paidUsageInClaim("JOB_PREP", id, row.claimedAt))) mode = { retry: true };
  // Codex provider (Pedro, 2026-12-08): a technical failure (timeout, expired login, missing binary, the worker's own
  // error) goes back to the queue WITHOUT using one of the person's attempts, up to MAX_FREE_RETRIES; then it counts.
  if (mode.free && (row.freeRetries ?? 0) < MAX_FREE_RETRIES) {
    // R2-m1 · not claimed again before a growing back-off, so it does not sit at the head of the queue.
    await appDb().jobPrep.update({ where: { id }, data: { status: "QUEUED", freeRetries: { increment: 1 }, leaseUntil: null, retryAfter: freeRetryAfter(now, row.freeRetries ?? 0), error: reason.slice(0, 500) } });
    return { ok: true, status: 200, state: "QUEUED", retry: false, free: true };
  }
  if (mode.free) mode = { retry: true };
  const last = row.attempts + 1 >= MAX_ATTEMPTS;
  if (mode.again && !last) {
    await appDb().jobPrep.update({ where: { id }, data: { attempts: { increment: 1 }, leaseUntil: new Date(now.getTime() + 30 * 60_000), error: reason.slice(0, 500) } });
    return { ok: true, status: 200, state: "RUNNING", retry: true };
  }
  const failed = !mode.retry || mode.again || last;
  await appDb().jobPrep.update({
    where: { id },
    data: { status: failed ? "FAILED" : "QUEUED", attempts: { increment: 1 }, leaseUntil: null, error: reason.slice(0, 500), ...(failed ? { finishedAt: now } : {}) },
  });
  if (failed) await noticeAiFailed("JOB_PREP", id);
  return { ok: true, status: 200, state: failed ? "FAILED" : "QUEUED", retry: false };
}

/** APP-557 · "Está certo" on a name to confirm (preparation or letter). Only the row's own flags; free, no AI. */
export async function confirmPrepFlag(accountId: string, prepId: string, id: string): Promise<boolean> {
  const row = await appDb().jobPrep.findFirst({ where: { id: prepId, accountId, status: "READY" }, select: { id: true, kind: true, report: true, confirmedFlags: true } });
  if (!row) return false;
  const next = confirmFlagIn(prepKind(row.kind) === "LETTER" ? "letter" : "prep", (row.report as { flags?: unknown } | null)?.flags, row.confirmedFlags, id);
  if (!next) return false;
  await appDb().jobPrep.update({ where: { id: row.id }, data: { confirmedFlags: next as unknown as Prisma.InputJsonValue } });
  return true;
}

/**
 * Part 2 (prep_letters) · "O que esta vaga pede e o teu CV não mostra": rules only (src/lib/app/job-cv-checklist.ts), read
 * against the newest CV the person can apply with (else the profile), with the profile's languages and roles.
 */
export async function jobCvChecklist(accountId: string, jobRef: string, locale: string, now: Date) {
  const db = appDb();
  const [profile, roles, version] = await Promise.all([
    db.proProfile.findUnique({ where: { accountId }, select: { country: true, workAuth: true, languages: true, headline: true, summary: true } }),
    db.proExperience.findMany({ where: { accountId }, select: { title: true, company: true, startDate: true, endDate: true, current: true, bullets: true } }),
    createSourceIds(accountId).then((hidden) => db.cvVersion.findFirst({ where: { accountId, source: { in: REVIEWABLE_SOURCES }, id: { notIn: [...hidden] } }, orderBy: { updatedAt: "desc" }, select: { id: true, doc: true } })),
  ]);
  const job = await jobSource(jobRef, appLocale(locale), true, profile);
  if (!job) return null;
  const skills = await db.proSkill.findMany({ where: { accountId }, select: { name: true } }).catch(() => [] as { name: string }[]);
  const parsed = version ? cvDocSchema.safeParse(version.doc) : null;
  const doc = parsed?.success ? parsed.data : null;
  const profileText = [profile?.headline, profile?.summary, ...skills.map((x) => x.name), ...roles.flatMap((r) => [r.title, r.company, ...(Array.isArray(r.bullets) ? (r.bullets as unknown[]).map(String) : [])])].filter(Boolean).join("\n");
  const langs = Array.isArray(profile?.languages) ? (profile!.languages as { code?: unknown }[]).map((l) => (typeof l?.code === "string" ? l.code : "")).filter(Boolean) : [];
  const months = workMonths(roles.map((r) => ({ title: r.title, company: r.company ?? "", startDate: r.startDate ?? "", endDate: r.endDate ?? "", current: r.current, bullets: [] })), now);
  const [title, ...rest] = job.text.split("\n\n");
  const items = cvChecklist({ title: job.title || title, text: rest.join("\n\n"), languages: [] }, { text: [doc ? cvDocText(doc) : "", profileText].join("\n"), languages: langs, months });
  return { items, versionId: version?.id ?? null };
}

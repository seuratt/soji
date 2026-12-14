import { appDb, appJobReader } from "@/lib/app/db";
import { cleanContact, versionContact } from "@/lib/cv/render";
import { cvDocSchema } from "@/lib/app/cv-doc";
import { ensureCvFromProfile } from "@/lib/app/base-cv";
import { getAppSettings } from "@/lib/app/settings";
import { REVIEWABLE_SOURCES } from "@/lib/app/cv-ai/core";
import { jobPrepUsage } from "@/lib/app/job-prep/service";
import type { Entitlement } from "@/lib/app/entitlements";
import { loadScoreCtx } from "@/lib/app/cv-score-ctx";
import { safeScore } from "@/lib/app/cv-score";
import type { CvDoc } from "@/lib/cv/render";
import type { AiState, CvSource, VersionRow } from "@/lib/app/cv-rows";
import { cleanDeclined, cvChanges, editedChanges, reinforceQuestions, whysFrom } from "@/lib/app/ai/changes";
import { cleanupFailedCreateSources, createSourceIds } from "@/lib/app/ai/create-source";
import { SCORED_LOCALES } from "@/lib/app/ai/decisions";
import { flagViews, notVerifiedIn } from "@/lib/app/ai/flags";
import { aiRequestsPaused } from "@/lib/app/ai/cost";
import { currentCvAiConsentVersion, currentJobPrepConsentVersion, cvRequestProviders, hasCvAiConsent, hasJobPrepConsent } from "@/lib/app/job-prep/core";

const SOURCES = ["BASE", "MANUAL", "MM_WEEKLY", "AI_REVIEW", "AI_LANG", "AI_JOB"] as const;
const asSource = (s: string): CvSource => ((SOURCES as readonly string[]).includes(s) ? (s as CvSource) : "MANUAL");
const arr = <T,>(v: unknown): T[] => (Array.isArray(v) ? (v as T[]) : []);

type Account = { id: string; name: string | null; email: string; cvAiConsentAt: Date | null; cvAiConsentVersion?: string | null; jobPrepConsentAt?: Date | null; jobPrepConsentVersion?: string | null };
type Ent = Pick<Entitlement, "can" | "aiTrialBlocked" | "paid" | "trialLimited">;

/**
 * The account's CV versions with score, usage, the job a prepared version was made for, the AI state of each and the
 * AI quota (moved from the v1 CVs page, APP-530, so the v1 page and the Perfil v2 list read the same rows).
 * Versions made before scoring existed get their score the first time this runs (rules only), when the plan can edit.
 */
export async function loadCvVersions(account: Account, ent: Ent, l: string): Promise<{ rows: VersionRow[]; ai: AiState }> {
  const now = new Date();
  // APP-558 I3: failed "Criar o meu CV" sources are removed; the internal source of a CREATE is never listed (Lead 6).
  await cleanupFailedCreateSources(account.id).catch(() => 0);
  // CV Studio: a CV that only lives in the profile becomes one editable "CV base" version.
  await ensureCvFromProfile(account);
  const hidden = await createSourceIds(account.id);
  const [allVersions, usage, requests, settings, pool, file] = await Promise.all([
    appDb().cvVersion.findMany({ where: { accountId: account.id }, orderBy: { updatedAt: "desc" } }),
    appDb().proApplication.groupBy({ by: ["cvVersionId"], where: { accountId: account.id, cvVersionId: { not: null } }, _count: true }),
    appDb().aiCvRequest.findMany({ where: { accountId: account.id, createdAt: { gte: new Date(now.getTime() - 14 * 86_400_000) } }, orderBy: { createdAt: "desc" } }),
    getAppSettings(),
    // APP-559: the one weekly AI pool (preparations + CV AI), not a separate CV quota.
    jobPrepUsage(account.id, ent as Entitlement, now),
    appDb().proCvFile.findUnique({ where: { accountId: account.id }, select: { id: true } }),
  ]);
  // R2-m3 · paused for THIS account: what a new review/translation of it may use (switch on → Codex too).
  const paused = await aiRequestsPaused(now, cvRequestProviders(settings.aiCodexConsent));
  const versions = allVersions.filter((v) => !hidden.has(v.id));
  // Lead 2: the job preparation's own reasons per change (report.changes[].why).
  const jobReports = new Map(
    (await appDb().jobPrep.findMany({ where: { accountId: account.id, resultVersionId: { in: versions.filter((v) => v.source === "AI_JOB").map((v) => v.id) } }, select: { resultVersionId: true, report: true } })).map((r) => [r.resultVersionId!, r.report]),
  );
  const unscored = versions.filter((v) => v.score === null);
  if (unscored.length && ent.can("cvVersions", "edit")) {
    const ctx = await loadScoreCtx(account.id);
    for (const v of unscored) {
      const d = cvDocSchema.safeParse(v.doc);
      const score = d.success ? safeScore(d.data as CvDoc, versionContact(v.contact, account), v.locale, ctx) : null;
      if (score === null) continue;
      v.score = score;
      await appDb().cvVersion.update({ where: { id: v.id }, data: { score, scoreAt: now } });
    }
  }
  const jobSlugs = versions.filter((v) => v.source === "MM_WEEKLY" && v.jobId).map((v) => v.jobId!);
  const jobs = jobSlugs.length
    ? await appJobReader().findMany({ where: { slug: { in: jobSlugs } }, select: { slug: true, company: true, translations: { where: { locale: { in: [l, "en"] } }, select: { locale: true, title: true } } } })
    : [];
  const jobBy = new Map(jobs.map((j) => [j.slug, { title: (j.translations.find((t) => t.locale === l) ?? j.translations[0])?.title ?? j.slug, company: j.company }]));
  const usedBy = new Map(usage.map((u) => [u.cvVersionId!, u._count]));
  const byId = new Map(allVersions.map((v) => [v.id, v]));
  const createdBy = new Set(requests.filter((r) => r.kind === "CREATE" && r.resultVersionId).map((r) => r.resultVersionId!));
  const reportBy = new Map(requests.filter((r) => r.resultVersionId).map((r) => [r.resultVersionId!, { ...((r.report as { changes?: unknown; notes?: unknown; flags?: unknown } | null) ?? {}), redactions: r.redactions ?? 0 }]));

  const rows: VersionRow[] = versions.flatMap((v) => {
    const doc = cvDocSchema.safeParse(v.doc);
    if (!doc.success) return [];
    const parent = v.parentId ? byId.get(v.parentId) : undefined;
    // Latest request made from this version: shows "preparing…" or "failed" until a newer one replaces it.
    const last = requests.find((r) => r.versionId === v.id);
    const ai = last && last.kind !== "CREATE" && (last.status === "QUEUED" || last.status === "CLAIMED" || last.status === "FAILED") ? { status: last.status as "QUEUED" | "CLAIMED" | "FAILED", kind: last.kind as "REVIEW" | "LANGUAGE" } : null;
    const rep = reportBy.get(v.id);
    // APP-557/558: per-change review against the parent (AI_REVIEW, AI_JOB), and the reinforcing questions (A6).
    const parentDoc = parent ? cvDocSchema.safeParse(parent.doc) : null;
    const aiDoc = cvDocSchema.safeParse(v.aiDoc ?? v.doc);
    const whys = whysFrom(v.source === "AI_JOB" ? jobReports.get(v.id) : rep);
    const changes = (v.source === "AI_REVIEW" || v.source === "AI_JOB") && parentDoc?.success && aiDoc.success ? cvChanges(parentDoc.data as CvDoc, aiDoc.data as CvDoc, whys) : null;
    const declined = changes ? cleanDeclined(changes, v.aiDeclined) : [];
    const whole = !!parent && parent.locale !== v.locale;
    const created = createdBy.has(v.id);
    const questions = created
      ? arr<string>((rep as { questions?: unknown } | null | undefined)?.questions).slice(0, 5).map((q, i) => ({ id: `c:${i}`, question: q, bullet: null }))
      : v.source === "AI_REVIEW"
        ? reinforceQuestions(doc.data as CvDoc, l).map((q) => ({ id: q.id, question: q.question, bullet: q.bullet }))
        : [];
    return [
      {
        id: v.id,
        label: v.label,
        source: asSource(v.source),
        updatedAt: v.updatedAt.toISOString(),
        doc: doc.data as VersionRow["doc"],
        locale: v.locale,
        template: v.template,
        score: v.score,
        parentScore: parent?.score ?? null,
        parentLabel: parent?.label ?? null,
        usedIn: usedBy.get(v.id) ?? 0,
        job: v.source === "MM_WEEKLY" && v.jobId ? (jobBy.get(v.jobId) ?? { title: v.jobId, company: null }) : null,
        reviewable: REVIEWABLE_SOURCES.includes(v.source),
        ai,
        report: rep ? { changes: arr(rep.changes), notes: arr<string>(rep.notes), redactions: rep.redactions, flags: arr(rep.flags) } : null,
        sectionOrder: Array.isArray(v.sectionOrder) ? (v.sectionOrder as string[]) : null,
        contact: v.contact && typeof v.contact === "object" ? cleanContact(v.contact) : null,
        accent: v.accent ?? null,
        review:
          changes && parent && parentDoc?.success && aiDoc.success
            ? {
                changes,
                declined,
                edited: editedChanges(changes, parentDoc.data as CvDoc, aiDoc.data as CvDoc, declined, doc.data as CvDoc),
                mode: whole ? ("whole" as const) : ("field" as const),
                useSource: whole && changes.length > 0 && declined.length === changes.length,
                sourceVersionId: parent.id,
                noScore: !SCORED_LOCALES.includes(v.locale),
              }
            : null,
        questions,
        created,
        createdFresh: created && v.updatedAt.getTime() - v.createdAt.getTime() < 60_000,
        flags: flagViews("cv", rep?.flags, v.confirmedFlags),
        notVerified: notVerifiedIn(rep?.flags),
      },
    ];
  });
  const ai: AiState = {
    visible: ent.can("cvAi", "view") || ent.aiTrialBlocked,
    enabled: settings.cvAiEnabled,
    can: ent.can("cvAi", "edit"),
    trialBlocked: ent.aiTrialBlocked,
    // Credits (13/12): pool.left already counts the pack credits (CV_REVIEW ×2, JOB_PREP ×3), net of what was spent.
    quotaLeft: pool.left,
    quotaLimit: pool.limit,
    consented: hasCvAiConsent(account, settings.aiCodexConsent),
    /** Codex provider · the switch "ai_codex_consent": the consent dialog names Anthropic and OpenAI. */
    codexConsent: settings.aiCodexConsent,
    consentVersion: currentCvAiConsentVersion(settings.aiCodexConsent),
    prepConsented: hasJobPrepConsent({ jobPrepConsentAt: account.jobPrepConsentAt ?? null, jobPrepConsentVersion: account.jobPrepConsentVersion ?? null }, settings.aiCodexConsent),
    prepConsentVersion: currentJobPrepConsentVersion(settings.aiCodexConsent),
    creating: (() => {
      const c = requests.find((r) => r.kind === "CREATE");
      return c && c.status !== "READY" ? { status: c.status as "QUEUED" | "CLAIMED" | "FAILED", error: c.error } : null;
    })(),
    paused,
    hasFile: !!file,
    trial: ent.trialLimited,
  };
  return { rows, ai };
}

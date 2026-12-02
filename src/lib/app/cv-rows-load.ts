import { appDb, appJobReader } from "@/lib/app/db";
import { cvDocSchema } from "@/lib/app/cv-doc";
import { getAppSettings } from "@/lib/app/settings";
import { REVIEWABLE_SOURCES } from "@/lib/app/cv-ai/core";
import { jobPrepUsage } from "@/lib/app/job-prep/service";
import type { Entitlement } from "@/lib/app/entitlements";
import { loadScoreCtx } from "@/lib/app/cv-score-ctx";
import { safeScore } from "@/lib/app/cv-score";
import type { CvDoc } from "@/lib/cv/render";
import type { AiState, CvSource, VersionRow } from "@/lib/app/cv-rows";

const SOURCES = ["BASE", "MANUAL", "MM_WEEKLY", "AI_REVIEW", "AI_LANG", "AI_JOB"] as const;
const asSource = (s: string): CvSource => ((SOURCES as readonly string[]).includes(s) ? (s as CvSource) : "MANUAL");
const arr = <T,>(v: unknown): T[] => (Array.isArray(v) ? (v as T[]) : []);

type Account = { id: string; name: string | null; email: string; cvAiConsentAt: Date | null };
type Ent = Pick<Entitlement, "can" | "aiTrialBlocked" | "paid" | "trialLimited">;

/**
 * The account's CV versions with score, usage, the job a prepared version was made for, the AI state of each and the
 * AI quota (moved from the v1 CVs page, APP-530, so the v1 page and the Perfil v2 list read the same rows).
 * Versions made before scoring existed get their score the first time this runs (rules only), when the plan can edit.
 */
export async function loadCvVersions(account: Account, ent: Ent, l: string): Promise<{ rows: VersionRow[]; ai: AiState }> {
  const now = new Date();
  const [versions, usage, requests, settings, pool, packCredits] = await Promise.all([
    appDb().cvVersion.findMany({ where: { accountId: account.id }, orderBy: { updatedAt: "desc" } }),
    appDb().proApplication.groupBy({ by: ["cvVersionId"], where: { accountId: account.id, cvVersionId: { not: null } }, _count: true }),
    appDb().aiCvRequest.findMany({ where: { accountId: account.id, createdAt: { gte: new Date(now.getTime() - 14 * 86_400_000) } }, orderBy: { createdAt: "desc" } }),
    getAppSettings(),
    // APP-559: the one weekly AI pool (preparations + CV AI), not a separate CV quota.
    jobPrepUsage(account.id, ent as Entitlement, now),
    // M9: CV_REVIEW pack credits still pass a CV AI request once the pool is used (same rule as createRequest).
    appDb().proCredit.aggregate({ where: { accountId: account.id, kind: "CV_REVIEW" }, _sum: { qty: true } }).then((r) => Math.max(0, r._sum.qty ?? 0)),
  ]);
  const unscored = versions.filter((v) => v.score === null);
  if (unscored.length && ent.can("cvVersions", "edit")) {
    const ctx = await loadScoreCtx(account.id);
    for (const v of unscored) {
      const d = cvDocSchema.safeParse(v.doc);
      const score = d.success ? safeScore(d.data as CvDoc, { name: account.name || undefined, email: account.email }, v.locale, ctx) : null;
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
  const byId = new Map(versions.map((v) => [v.id, v]));
  const reportBy = new Map(requests.filter((r) => r.resultVersionId).map((r) => [r.resultVersionId!, { ...((r.report as { changes?: unknown; notes?: unknown; flags?: unknown } | null) ?? {}), redactions: r.redactions ?? 0 }]));

  const rows: VersionRow[] = versions.flatMap((v) => {
    const doc = cvDocSchema.safeParse(v.doc);
    if (!doc.success) return [];
    const parent = v.parentId ? byId.get(v.parentId) : undefined;
    // Latest request made from this version: shows "preparing…" or "failed" until a newer one replaces it.
    const last = requests.find((r) => r.versionId === v.id);
    const ai = last && (last.status === "QUEUED" || last.status === "CLAIMED" || last.status === "FAILED") ? { status: last.status as "QUEUED" | "CLAIMED" | "FAILED", kind: last.kind as "REVIEW" | "LANGUAGE" } : null;
    const rep = reportBy.get(v.id);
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
      },
    ];
  });
  const ai: AiState = {
    visible: ent.can("cvAi", "view") || ent.aiTrialBlocked,
    enabled: settings.cvAiEnabled,
    can: ent.can("cvAi", "edit"),
    trialBlocked: ent.aiTrialBlocked,
    quotaLeft: pool.left + packCredits,
    quotaLimit: pool.limit,
    consented: !!account.cvAiConsentAt,
  };
  return { rows, ai };
}

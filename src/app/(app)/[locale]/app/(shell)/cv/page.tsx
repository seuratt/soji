import { trialPreviewPrice } from "@/lib/pro/account-price";
import { appDb, appJobReader } from "@/lib/app/db";
import { currentAccess } from "@/lib/app/entitlements-server";
import { appLocale, appPath } from "@/lib/app/copy";
import { CV_COPY } from "@/lib/app/copy-cv";
import { cvDocSchema } from "@/lib/app/cv-doc";
import { intlLocale } from "@/lib/app/money";
import { getAppSettings } from "@/lib/app/settings";
import { AI_REQUESTS_PER_WEEK, REVIEWABLE_SOURCES } from "@/lib/app/cv-ai/core";
import { quotaUsed } from "@/lib/app/cv-ai/service";
import { loadScoreCtx } from "@/lib/app/cv-score-ctx";
import { safeScore } from "@/lib/app/cv-score";
import type { CvDoc } from "@/lib/cv/render";
import { CvVersions, type AiState, type VersionRow } from "@/components/app/cv-versions";
import { LockedPreview } from "@/components/app/states";
import { FileText } from "lucide-react";
import { v2Redirect } from "@/lib/app/v2-redirect-server";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  return { title: CV_COPY[appLocale((await params).locale)].title };
}

const SOURCES = ["BASE", "MANUAL", "MM_WEEKLY", "AI_REVIEW", "AI_LANG", "AI_JOB"] as const;
const asSource = (s: string): VersionRow["source"] => ((SOURCES as readonly string[]).includes(s) ? (s as VersionRow["source"]) : "MANUAL");
const arr = <T,>(v: unknown): T[] => (Array.isArray(v) ? (v as T[]) : []);

/** CV versions (APP-063 + spec CV IA). Free never-paid: locked preview; downgraded: download only. */
export default async function CvPage({ params, searchParams }: { params: Promise<{ locale: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  // APP-512: v2 accounts move to the new home of this route once that v2 screen is live (V2_SCREENS).
  await v2Redirect("cv", (await params).locale, searchParams);
  const l = appLocale((await params).locale);
  const c = CV_COPY[l];
  const { account, ent } = await currentAccess();
  if (!account) return null;
  if (!ent.can("cvVersions", "view")) {
    const previewPrice = await trialPreviewPrice(account, l);
    return (
      <div className="flex flex-col gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">{c.title}</h1>
          <p className="text-muted-foreground">{c.intro}</p>
        </div>
        <LockedPreview title={c.locked.title} body={c.locked.body} {...previewPrice} href={appPath(l, "/billing")}>
          <ul className="grid gap-3 sm:grid-cols-3">
            {[c.baseLabel, c.ai.improve, c.ai.translate].map((t) => (
              <li key={t} className="flex items-center gap-3 rounded-xl border bg-card p-4">
                <FileText className="size-5 text-muted-foreground" />
                {t}
              </li>
            ))}
          </ul>
        </LockedPreview>
      </div>
    );
  }
  const now = new Date();
  const [versions, usage, requests, settings, used] = await Promise.all([
    appDb().cvVersion.findMany({ where: { accountId: account.id }, orderBy: { updatedAt: "desc" } }),
    appDb().proApplication.groupBy({ by: ["cvVersionId"], where: { accountId: account.id, cvVersionId: { not: null } }, _count: true }),
    appDb().aiCvRequest.findMany({ where: { accountId: account.id, createdAt: { gte: new Date(now.getTime() - 14 * 86_400_000) } }, orderBy: { createdAt: "desc" } }),
    getAppSettings(),
    quotaUsed(account.id, now),
  ]);
  // Versions made before scoring existed get their score the first time the page opens (rules only, at most 20 versions).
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
  const reportBy = new Map(requests.filter((r) => r.resultVersionId).map((r) => [r.resultVersionId!, r.report as { changes?: unknown; notes?: unknown } | null]));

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
        report: rep ? { changes: arr(rep.changes), notes: arr<string>(rep.notes) } : null,
        sectionOrder: Array.isArray(v.sectionOrder) ? (v.sectionOrder as string[]) : null,
      },
    ];
  });
  const aiState: AiState = {
    visible: ent.can("cvAi", "view") || ent.aiTrialBlocked,
    enabled: settings.cvAiEnabled,
    can: ent.can("cvAi", "edit"),
    trialBlocked: ent.aiTrialBlocked,
    quotaLeft: Math.max(0, AI_REQUESTS_PER_WEEK - used),
    consented: !!account.cvAiConsentAt,
  };
  return (
    <CvVersions
      rows={rows}
      c={c}
      canEdit={ent.can("cvVersions", "edit")}
      exportBase={appPath(l, "/cv")}
      applicationsHref={appPath(l, "/applications")}
      matchesHref={appPath(l, "/matches")}
      billingHref={appPath(l, "/billing")}
      dateFmt={intlLocale(l)}
      ai={aiState}
    />
  );
}

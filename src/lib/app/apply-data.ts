import { appDb } from "@/lib/app/db";
import { createSourceIds } from "@/lib/app/ai/create-source";
import type { Entitlement } from "@/lib/app/entitlements";
import { cvDisplayLabel } from "@/lib/app/cv-rows";
import { CV_V2_COPY } from "@/lib/app/copy-cv-v2";
import { appLocale } from "@/lib/app/copy";
import { rankCvChoices, type CvChoice } from "@/lib/app/apply-flow";

/** What the "Candidatar" flow needs about the person for one role (APP-552), loaded with the panel's one server call. */
export type ApplyData = {
  /** The CVs the person can apply with: versions made or improved in the App (plans that see versions) and the imported file. */
  cvs: CvChoice[];
  /** The role on the board, when it is there: status, the CV linked to it and the "Já te candidataste?" timestamps. */
  app: { id: string; status: string; cvVersionId: string | null; cvChoice: string | null; listingOpenedAt: string | null; applyAskedAt: string | null } | null;
};

const iso = (d: Date | null) => (d ? d.toISOString() : null);

export async function loadApplyData(account: { id: string; locale: string }, ent: Pick<Entitlement, "can">, jobRef: string): Promise<ApplyData> {
  const l = appLocale(account.locale);
  const versionsVisible = ent.can("cvVersions", "view");
  const [versions, file, app] = await Promise.all([
    versionsVisible
      ? createSourceIds(account.id).then((hidden) => appDb().cvVersion.findMany({ where: { accountId: account.id, id: { notIn: [...hidden] } }, orderBy: { updatedAt: "desc" }, take: 20, select: { id: true, label: true, source: true, jobId: true, score: true, updatedAt: true } }))
      : Promise.resolve([]),
    appDb().proCvFile.findUnique({ where: { accountId: account.id }, select: { fileName: true, fileType: true, createdAt: true } }),
    appDb().proApplication.findFirst({
      where: { accountId: account.id, jobSlug: jobRef },
      orderBy: { createdAt: "asc" },
      select: { id: true, status: true, cvVersionId: true, cvChoice: true, listingOpenedAt: true, applyAskedAt: true },
    }),
  ]);
  const prepared = CV_V2_COPY[l].source.MM_WEEKLY;
  const cvs = rankCvChoices([
    ...versions.map((v) => ({
      key: `v:${v.id}`,
      kind: "version" as const,
      id: v.id,
      label: cvDisplayLabel(v.label, prepared),
      source: v.source,
      at: v.updatedAt.toISOString(),
      score: v.score,
      forThisJob: (v.source === "AI_JOB" || v.source === "MM_WEEKLY") && v.jobId === jobRef,
      forOtherJob: (v.source === "AI_JOB" || v.source === "MM_WEEKLY") && v.jobId !== jobRef,
    })),
    ...(file ? [{ key: "file", kind: "file" as const, id: null, label: file.fileName, source: "FILE", at: file.createdAt.toISOString(), score: null, forThisJob: false, fileType: /docx|word/i.test(file.fileType) ? ("docx" as const) : ("pdf" as const) }] : []),
  ]);
  return {
    cvs,
    app: app ? { id: app.id, status: app.status, cvVersionId: app.cvVersionId, cvChoice: app.cvChoice, listingOpenedAt: iso(app.listingOpenedAt), applyAskedAt: iso(app.applyAskedAt) } : null,
  };
}

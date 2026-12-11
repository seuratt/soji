import { appDb } from "@/lib/app/db";
import { noticeAiFailed } from "@/lib/app/ai/failure-notice";

/**
 * APP-558 · Lead decision 6 + QA I3: the BASE version a "Criar o meu CV" request keeps as its source is internal. It is
 * never listed, never selectable, never the default source of a preparation and never counts as "has a CV". A source whose
 * CREATE requests all failed (and that nothing else uses) is removed, so failures leave nothing behind.
 */
export async function createSourceIds(accountId: string): Promise<Set<string>> {
  const rows = await appDb().aiCvRequest.findMany({ where: { accountId, kind: "CREATE" }, select: { versionId: true } });
  return new Set(rows.map((r) => r.versionId));
}

/** A CV the person can use: a visible version or an uploaded file. */
export async function hasVisibleCv(accountId: string): Promise<boolean> {
  const [hidden, file] = await Promise.all([createSourceIds(accountId), appDb().proCvFile.findUnique({ where: { accountId }, select: { id: true } })]);
  if (file) return true;
  return (await appDb().cvVersion.count({ where: { accountId, id: { notIn: [...hidden] } } })) > 0;
}

/** Deletes one internal CREATE source when every CREATE request on it failed and nothing else uses it. */
async function dropIfDead(accountId: string, versionId: string): Promise<number> {
  const reqs = await appDb().aiCvRequest.findMany({ where: { accountId, versionId }, select: { kind: true, status: true } });
  if (!reqs.length || reqs.some((r) => r.kind !== "CREATE" || r.status !== "FAILED")) return 0;
  const [children, apps, preps] = await Promise.all([
    appDb().cvVersion.count({ where: { accountId, parentId: versionId } }),
    appDb().proApplication.count({ where: { accountId, cvVersionId: versionId } }),
    appDb().jobPrep.count({ where: { accountId, versionId } }),
  ]);
  if (children || apps || preps) return 0;
  return (await appDb().cvVersion.deleteMany({ where: { id: versionId, accountId, source: "BASE" } })).count;
}

/**
 * Called by the CV AI queue the moment a request turns FAILED (fix round 1, Lead): a failed CREATE leaves nothing behind.
 * Any other kind, or a request that is not FAILED, is ignored. Never throws (a failure here must not break the queue).
 */
export async function dropFailedCreateSource(requestId: string): Promise<void> {
  // F0.2 · every CV AI request that turns FAILED passes through here: the person gets one bell notice and one e-mail.
  await noticeAiFailed("CV_AI", requestId);
  try {
    const r = await appDb().aiCvRequest.findUnique({ where: { id: requestId }, select: { accountId: true, versionId: true, kind: true, status: true } });
    if (r?.kind === "CREATE" && r.status === "FAILED") await dropIfDead(r.accountId, r.versionId);
  } catch (e) {
    console.error("[app] create source cleanup failed", e instanceof Error ? e.message : e);
  }
}

/** Safety net for older rows (failed before the queue hook existed): removes every dead internal source of the account. */
export async function cleanupFailedCreateSources(accountId: string): Promise<number> {
  const reqs = await appDb().aiCvRequest.findMany({ where: { accountId, kind: "CREATE", status: "FAILED" }, select: { versionId: true } });
  let n = 0;
  for (const id of new Set(reqs.map((r) => r.versionId))) n += await dropIfDead(accountId, id);
  return n;
}

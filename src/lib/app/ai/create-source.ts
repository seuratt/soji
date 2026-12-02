import { appDb } from "@/lib/app/db";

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

/** Removes the internal sources of failed CREATE requests (no READY/queued request, no child, no application, no preparation). */
export async function cleanupFailedCreateSources(accountId: string): Promise<number> {
  const reqs = await appDb().aiCvRequest.findMany({ where: { accountId, kind: "CREATE" }, select: { versionId: true, status: true } });
  const byVersion = new Map<string, string[]>();
  for (const r of reqs) byVersion.set(r.versionId, [...(byVersion.get(r.versionId) ?? []), r.status]);
  const dead = [...byVersion].filter(([, st]) => st.every((s) => s === "FAILED")).map(([id]) => id);
  let n = 0;
  for (const id of dead) {
    const [children, apps, preps, others] = await Promise.all([
      appDb().cvVersion.count({ where: { accountId, parentId: id } }),
      appDb().proApplication.count({ where: { accountId, cvVersionId: id } }),
      appDb().jobPrep.count({ where: { accountId, versionId: id } }),
      appDb().aiCvRequest.count({ where: { accountId, versionId: id, kind: { not: "CREATE" } } }),
    ]);
    if (children || apps || preps || others) continue;
    n += (await appDb().cvVersion.deleteMany({ where: { id, accountId, source: "BASE" } })).count;
  }
  return n;
}

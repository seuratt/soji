import { prisma } from "@/lib/prisma";
import { wdb } from "./db";
import { gunz } from "./store";
import { visaSignal } from "./visa";

/**
 * Facts read from a posting's text and stored on WorldJob so the list can filter on them (SEO-21 visa). New and changed roles
 * get them when stored (store.ts, workday.ts, mirror.ts); rows stored before a signal existed get them from
 * `backfillWorldSignals`, which reads mirrored remote roles' text from TechJob (they keep no description here).
 */
export const roleSignals = (description: string) => ({ visa: visaSignal(description) });

export type BackfillResult = { read: number; changed: number; next: string | null };

/** One batch of rows after `cursor` (ordered by id). Call again with `next` until it is null. Only changed rows are written. */
export async function backfillWorldSignals(cursor = "", batch = 500): Promise<BackfillResult> {
  const db = wdb();
  const rows = await db.worldJob.findMany({
    where: { id: { gt: cursor } },
    select: { id: true, externalId: true, techSlug: true, descZ: true, visa: true },
    orderBy: { id: "asc" },
    take: batch,
  });
  const mirrored = rows.filter((r) => r.techSlug && !r.descZ).map((r) => r.externalId);
  const techText = new Map(
    mirrored.length ? (await prisma.techJob.findMany({ where: { externalId: { in: mirrored } }, select: { externalId: true, description: true } })).map((t) => [t.externalId, t.description]) : [],
  );
  let changed = 0;
  for (const r of rows) {
    const text = r.descZ ? gunz(r.descZ) : techText.get(r.externalId) ?? "";
    const s = roleSignals(text);
    if (s.visa === r.visa) continue;
    await db.worldJob.update({ where: { id: r.id }, data: s });
    changed++;
  }
  return { read: rows.length, changed, next: rows.length === batch ? rows[rows.length - 1].id : null };
}

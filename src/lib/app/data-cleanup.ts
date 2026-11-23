import { unlinkAudit } from "@/lib/admin/app-audit";
import { prisma } from "@/lib/prisma";
import type { Prisma } from "@/generated/prisma-supabase";
import { usingAppPostgres } from "@/lib/app/db";
import { sdb } from "@/lib/supabase-db";
import { supabaseAdmin } from "@/lib/supabase/admin";

export const CV_BUCKET = "cv-files";
type CleanupKind = "cv" | "auth" | "supportAudit" | "inviteAudit";
const cleanupId = (kind: CleanupKind, value: string) => `${kind}:${value}`;

export function enqueueCleanup(
  db: Pick<Prisma.TransactionClient, "appDataCleanup">,
  kind: CleanupKind,
  value: string,
  readyAt = new Date(),
) {
  const id = cleanupId(kind, value);
  return db.appDataCleanup.upsert({ where: { id }, create: { id, kind, value, readyAt }, update: { readyAt } });
}

export async function drainDataCleanup(ids?: string[]) {
  if (!usingAppPostgres() || ids?.length === 0) return { removed: 0, pending: 0 };
  const now = new Date();
  const entries = await sdb().appDataCleanup.findMany({
    where: { readyAt: { lte: now }, ...(ids && { id: { in: ids } }) },
    orderBy: { readyAt: "asc" },
    take: 8,
  });
  let removed = 0;
  for (const entry of entries) {
    try {
      if (entry.kind === "supportAudit" || entry.kind === "inviteAudit") {
        await unlinkAudit(prisma, entry.kind === "supportAudit" ? "SUPPORT_TICKET" : "APP_INVITE", [entry.value]);
      } else if (entry.kind === "auth") {
        const { error } = await supabaseAdmin().auth.admin.deleteUser(entry.value);
        if (error && error.status !== 404) throw error;
      } else {
        const { error } = await supabaseAdmin().storage.from(CV_BUCKET).remove([entry.value]);
        if (error) throw error;
      }
      await sdb().appDataCleanup.deleteMany({ where: { id: entry.id } });
      removed++;
    } catch {
      // Keep the durable entry. Delay a failing item so other entries still make progress.
      await sdb().appDataCleanup.updateMany({
        where: { id: entry.id, readyAt: entry.readyAt },
        data: { readyAt: new Date(Date.now() + 10 * 60_000) },
      });
    }
  }
  return { removed, pending: entries.length - removed };
}

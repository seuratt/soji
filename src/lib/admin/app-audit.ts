import type { Prisma } from "@prisma/client";
import { randomUUID } from "node:crypto";
import { usingAppPostgres } from "@/lib/app/db";
import { prisma } from "@/lib/prisma";
import type { AppAdminActor, AppAdminCapability } from "./app-access";

export const founderRestoreReasons = {
  NOTICE_DELIVERY_FAILURE: "Notice delivery failure",
  ACCOUNT_LINK_CORRECTION: "Account link correction",
  APPROVED_EXCEPTION: "Approved exception",
} as const;

type AuditEntry = {
  targetId: string;
  targetType?: "ACCOUNT" | "SETTINGS" | "WEEKLY_MATCH" | "JOB" | "FOUNDER_LIST" | "SUPPORT_TICKET" | "APP_INVITE" | "BILLING_QUEUE" | "INCIDENT";
  action: "VIEW" | "EDIT" | "CREDIT" | "DOWNGRADE" | "TEST_ACCESS" | "CONFIGURE" | "QUEUE_CHANGE" | "REPORT_CLEAR" | "FOUNDER_RESTORE" | "FOUNDER_MERGE" | "EXPORT" | "SUPPORT_CHANGE" | "INVITE" | "PRO_GRANT" | "PRO_REVOKE" | "SERVICE_MESSAGE" | "SUBSCRIPTION";
  field?: string;
  reason: string;
  outcome?: "APPLIED" | "FAILED" | "UNKNOWN";
};

type AuditRow = {
  id: string; adminId: string | null; adminEmail: string; capability: string | null; accountId: string; targetType: string;
  action: string; field: string | null; reason: string | null; outcome: string | null; at: Date;
};
type OutboxDelegate = {
  create(args: { data: AuditRow }): Promise<unknown>;
  updateMany(args: { where: object; data: object }): Promise<unknown>;
};
type MysqlAuditDb = Pick<Prisma.TransactionClient, "adminAccessLog">;
/** A MySQL client/transaction (adminAccessLog) or a PostgreSQL App transaction (adminAuditOutbox). */
export type AuditDb = MysqlAuditDb | { adminAuditOutbox: OutboxDelegate };

function outboxOf(db: AuditDb): OutboxDelegate | undefined {
  // Prisma delegates are getters; the MySQL client has no adminAuditOutbox model, so this is undefined there.
  return (db as { adminAuditOutbox?: OutboxDelegate }).adminAuditOutbox;
}

/** Same columns for both stores, so a receipt can be copied to MySQL under the same id. */
export function auditRow(access: { actor: AppAdminActor; capability: AppAdminCapability } | null, entry: AuditEntry): AuditRow {
  return {
    id: randomUUID(),
    adminId: access?.actor.id ?? null,
    adminEmail: access?.actor.email ?? "",
    capability: access?.capability ?? null,
    accountId: entry.targetId,
    targetType: entry.targetType ?? "ACCOUNT",
    action: entry.action,
    field: entry.field ?? null,
    reason: entry.reason,
    outcome: entry.outcome ?? "APPLIED",
    at: new Date(),
  };
}

/**
 * Pass the mutation's transaction so a failed audit cannot leave a successful write behind.
 * MySQL: the row goes straight into AdminAccessLog. PostgreSQL: a receipt commits with the App write in
 * AdminAuditOutbox and flushAdminAuditOutbox() copies it to MySQL under the same id.
 */
export async function recordAppAdminAudit(
  db: AuditDb,
  access: { actor: AppAdminActor; capability: AppAdminCapability } | null,
  entry: AuditEntry,
) {
  const data = auditRow(access, entry);
  const outbox = outboxOf(db);
  if (outbox) await outbox.create({ data });
  else await (db as MysqlAuditDb).adminAccessLog.create({ data });
}

/**
 * Copy committed PostgreSQL audit receipts to MySQL. Safe to repeat or run concurrently: the MySQL insert
 * skips ids it already has, and a receipt is deleted only after its row exists there.
 */
export async function flushAdminAuditOutbox(limit = 200) {
  if (!usingAppPostgres()) return { copied: 0 };
  const { sdb } = await import("@/lib/supabase-db");
  const rows = await sdb().adminAuditOutbox.findMany({ orderBy: [{ at: "asc" }, { id: "asc" }], take: limit });
  if (!rows.length) return { copied: 0 };
  const ids = rows.map((row) => row.id);
  const present = async () => new Set((await prisma.adminAccessLog.findMany({ where: { id: { in: ids } }, select: { id: true } })).map((r) => r.id));
  const already = await present();
  const missing = rows.filter((row) => !already.has(row.id));
  // No skipDuplicates: MySQL INSERT IGNORE would also swallow a real refusal and the receipt would be lost.
  if (missing.length) {
    try {
      await prisma.adminAccessLog.createMany({ data: missing });
    } catch (error) {
      // A concurrent flush may have copied some of them; anything else stays in the outbox for the next pass.
      if ((error as { code?: string }).code !== "P2002") throw error;
    }
  }
  const copied = [...await present()];
  if (copied.length) await sdb().adminAuditOutbox.deleteMany({ where: { id: { in: copied } } });
  return { copied: copied.length - already.size };
}

/** Run after an audited App write committed. A failure here only delays the copy until the next cron pass. */
export async function afterAuditedWrite() {
  await flushAdminAuditOutbox().catch((error: unknown) => {
    console.error("[audit] outbox flush deferred:", error instanceof Error ? error.message : error);
  });
}

/**
 * Keep the minimum operator audit without the reference to an erased object. Pass the eraser's transaction:
 * MySQL rewrites AdminAccessLog; PostgreSQL rewrites receipts still in the outbox (rows already copied to
 * MySQL are scrubbed through the durable cleanup queue).
 */
export async function unlinkAudit(db: AuditDb, targetType: "SUPPORT_TICKET" | "APP_INVITE", ids: string[]) {
  if (!ids.length) return;
  const where = { targetType, accountId: { in: ids } };
  const data = { accountId: targetType === "SUPPORT_TICKET" ? "erased-support-ticket" : "erased-app-invite" };
  const outbox = outboxOf(db);
  if (outbox) await outbox.updateMany({ where, data });
  else await (db as MysqlAuditDb).adminAccessLog.updateMany({ where, data });
}

/** Keep the minimum operator audit without the reference to an erased conversation. */
export function unlinkSupportAudit(db: AuditDb, ticketIds: string[]) {
  return unlinkAudit(db, "SUPPORT_TICKET", ticketIds);
}

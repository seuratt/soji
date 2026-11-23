import type { Prisma } from "@prisma/client";
import { usingAppPostgres } from "@/lib/app/db";
import type { AppAdminActor, AppAdminCapability } from "./app-access";

export const founderRestoreReasons = {
  NOTICE_DELIVERY_FAILURE: "Notice delivery failure",
  ACCOUNT_LINK_CORRECTION: "Account link correction",
  APPROVED_EXCEPTION: "Approved exception",
} as const;

type AuditEntry = {
  targetId: string;
  targetType?: "ACCOUNT" | "SETTINGS" | "WEEKLY_MATCH" | "JOB" | "FOUNDER_LIST" | "SUPPORT_TICKET" | "APP_INVITE";
  action: "VIEW" | "EDIT" | "CREDIT" | "DOWNGRADE" | "TEST_ACCESS" | "CONFIGURE" | "QUEUE_CHANGE" | "REPORT_CLEAR" | "FOUNDER_RESTORE" | "EXPORT" | "SUPPORT_CHANGE" | "INVITE";
  field?: string;
  reason: string;
  outcome?: "APPLIED" | "FAILED" | "UNKNOWN";
};

/** Pass the mutation's transaction so a failed audit cannot leave a successful write behind. */
export async function recordAppAdminAudit(
  db: Pick<Prisma.TransactionClient, "adminAccessLog">,
  access: { actor: AppAdminActor; capability: AppAdminCapability },
  entry: AuditEntry,
) {
  await db.adminAccessLog.create({
    data: {
      adminId: access.actor.id,
      adminEmail: access.actor.email,
      capability: access.capability,
      accountId: entry.targetId,
      targetType: entry.targetType ?? "ACCOUNT",
      action: entry.action,
      field: entry.field,
      reason: entry.reason,
      outcome: entry.outcome ?? "APPLIED",
    },
  });
}

/** An App-domain write must share the MySQL audit transaction during the local pilot. */
export function requireMysqlAppAdminWrites() {
  if (usingAppPostgres()) throw new Error("Audited App mutations are unavailable on this backend");
}

/** Keep the minimum operator audit without the reference to an erased conversation. */
export async function unlinkSupportAudit(
  db: Pick<Prisma.TransactionClient, "adminAccessLog">,
  ticketIds: string[],
) {
  if (!ticketIds.length) return;
  await db.adminAccessLog.updateMany({
    where: { targetType: "SUPPORT_TICKET", accountId: { in: ticketIds } },
    data: { accountId: "erased-support-ticket" },
  });
}

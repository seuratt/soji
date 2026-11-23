import type { Prisma } from "@prisma/client";
import { unlinkAudit } from "@/lib/admin/app-audit";

/**
 * Called while the deleting account is locked. Preserve only the reference-free audit events.
 * MySQL scrubs AdminAccessLog in the same transaction. PostgreSQL scrubs receipts still in the outbox here
 * and passes `unlink` to queue the MySQL copy for the durable clean-up.
 */
export async function deleteAccountInvitations(
  tx: Prisma.TransactionClient,
  account: { id: string; email: string },
  unlink: (ids: string[]) => Promise<void> = (ids) => unlinkAudit(tx, "APP_INVITE", ids),
) {
  const invitations = await tx.appInvitation.findMany({
    where: { OR: [{ accountId: account.id }, { accountId: null, email: account.email }] }, select: { id: true },
  });
  if (!invitations.length) return;
  const ids = invitations.map(invite => invite.id);
  await tx.appInvitation.deleteMany({ where: { id: { in: ids } } });
  await unlink(ids);
}

import type { Prisma } from "@prisma/client";

/** Called while the deleting account is locked. Preserve only the reference-free audit events. */
export async function deleteAccountInvitations(tx: Prisma.TransactionClient, account: { id: string; email: string }) {
  const invitations = await tx.appInvitation.findMany({
    where: { OR: [{ accountId: account.id }, { accountId: null, email: account.email }] }, select: { id: true },
  });
  if (!invitations.length) return;
  const ids = invitations.map(invite => invite.id);
  await tx.appInvitation.deleteMany({ where: { id: { in: ids } } });
  await tx.adminAccessLog.updateMany({
    where: { targetType: "APP_INVITE", accountId: { in: ids } }, data: { accountId: "erased-app-invite" },
  });
}

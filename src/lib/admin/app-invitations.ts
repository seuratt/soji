import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { appDb } from "@/lib/app/db";
import { invitationState } from "@/lib/app/invitation-status";
import { requireAppAdmin } from "./app-access";
import { recordAppAdminAudit } from "./app-audit";

export const invitationSummarySelect = {
  id: true, accountId: true, name: true, email: true, locale: true, kind: true, revision: true,
  delivery: true, attemptedAt: true, expiresAt: true, acceptedAt: true, createdAt: true,
  grantState: true, grantUntil: true, grantReason: true, grantTicket: true, grantBy: true,
} as const;

export async function readAdminInvitation(id: string) {
  const access = await requireAppAdmin("accounts:manage");
  const invitation = await appDb().appInvitation.findUnique({
    where: { id }, select: { ...invitationSummarySelect, account: { select: { id: true, deletedAt: true } } },
  });
  if (!invitation || invitation.account?.deletedAt) notFound();
  await recordAppAdminAudit(prisma, access, { targetId: id, targetType: "APP_INVITE", action: "VIEW", reason: "INVITE_FILE" });
  return { ...invitation, state: invitationState(invitation) };
}

import { hashToken } from "@/lib/academy/crypto";
import { prisma } from "@/lib/prisma";

/**
 * APP-534 QA M1: the v2 "new password" page checks the link when it opens, so an expired or used link says so at once
 * instead of after the person types a new password. Read-only: never marks the token used, never sends anything.
 * Same conditions as `appReset` (src/app/actions/app-auth.ts), which still decides on submit.
 * Not a "use server" file on purpose: nothing here is callable from the browser.
 */
export type ResetTokenRow = { purpose: string; usedAt: Date | null; expiresAt: Date; learner: { deletedAt: Date | null } };

export function resetTokenUsableRow(t: ResetTokenRow | null, now = Date.now()): boolean {
  return !!t && t.purpose === "reset_password" && !t.usedAt && t.expiresAt.getTime() >= now && !t.learner.deletedAt;
}

export async function resetTokenUsable(token: string): Promise<boolean> {
  if (!/^[a-f0-9]{64}$/.test(token)) return false;
  const t = await prisma.academyAuthToken.findUnique({
    where: { tokenHash: hashToken(token) },
    select: { purpose: true, usedAt: true, expiresAt: true, learner: { select: { deletedAt: true } } },
  });
  return resetTokenUsableRow(t);
}

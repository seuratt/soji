"use server";

import { unstable_rethrow } from "next/navigation";
import { ZodError } from "zod";
import { deliverSupportReply } from "@/lib/app/support-delivery";
import { requireAppAdmin } from "@/lib/admin/app-access";
import { requireMysqlAppAdminWrites } from "@/lib/admin/app-audit";
import { prisma } from "@/lib/prisma";
import { SupportError, updateOperatorSupportTicket } from "@/lib/app/support";

export async function applySupportCommand(ticketId: string, input: unknown) {
  try {
    const receipt = await updateOperatorSupportTicket(ticketId, input);
    await deliverSupportReply(receipt.eventId).catch(() => console.error("[support] Reply delivery is pending review."));
    return { ok: true, version: receipt.version } as const;
  } catch (error) {
    unstable_rethrow(error);
    if (error instanceof SupportError) return { ok: false, code: error.code } as const;
    if (error instanceof ZodError) return { ok: false, code: "INVALID" } as const;
    console.error("[support] Could not apply an inbox command.");
    return { ok: false, code: "FAILED" } as const;
  }
}

export async function retrySupportReplyEmail(ticketId: string, eventId: string) {
  try {
    await requireAppAdmin("support:operate");
    requireMysqlAppAdminWrites();
    const failed = await prisma.supportDelivery.findFirst({
      where: { eventId, emailState: "FAILED", event: { ticketId, kind: "REPLY" } }, select: { eventId: true },
    });
    if (!failed) return false;
    await deliverSupportReply(eventId, true);
    return (await prisma.supportDelivery.findUnique({ where: { eventId }, select: { emailState: true } }))?.emailState === "SENT";
  } catch (error) {
    unstable_rethrow(error);
    return false;
  }
}

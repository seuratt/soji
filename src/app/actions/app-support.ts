"use server";

import { ZodError } from "zod";
import { createAccountSupportTicket, replyAccountSupportTicket, SupportError } from "@/lib/app/support";

type SupportResult =
  | { ok: true; id: string }
  | { ok: false; code: "INVALID" | "SIGNED_OUT" | "RESOLVED" | "INTAKE_PAUSED" | "FAILED" };

async function submitSupport(send: () => Promise<{ id: string }>): Promise<SupportResult> {
  try {
    return { ok: true, id: (await send()).id };
  } catch (error) {
    if (error instanceof ZodError) return { ok: false, code: "INVALID" };
    if (error instanceof SupportError && (error.code === "SIGNED_OUT" || error.code === "RESOLVED" || error.code === "INTAKE_PAUSED")) {
      return { ok: false, code: error.code };
    }
    return { ok: false, code: "FAILED" };
  }
}

export async function sendSupportOpening(input: unknown) {
  return submitSupport(() => createAccountSupportTicket(input));
}

export async function sendSupportReply(ticketId: string, input: unknown) {
  return submitSupport(async () => {
    await replyAccountSupportTicket(ticketId, input);
    return { id: ticketId };
  });
}

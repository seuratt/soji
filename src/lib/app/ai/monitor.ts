import { createHash } from "node:crypto";
import { prisma } from "@/lib/prisma";
import { sendOwnerAiAlert } from "./cost";

/**
 * APP-556 round 9 (owner decision B) · prompt injection is a MONITORING signal, not a rejection: the fact checks
 * (deterministic + verifier) are the guard. A suspected injection is stored with the item (`report.injection`: a short
 * hash of the snippet, never the text) and the owner gets an e-mail at most once an hour. Processing continues.
 */
export const INJECTION_ALERT_KEY = "ai_injection_alert_at";
export const INJECTION_ALERT_EVERY_MS = 60 * 60_000;

export const snippetHash = (snippet: string) => createHash("sha256").update(snippet.trim().slice(0, 500)).digest("hex").slice(0, 16);

/** The first line of `text` that looks like an instruction to the model (for the hash), or the start of the text. */
export function injectionSnippet(text: string, test: (s: string) => boolean): string {
  return text.split(/\n+/).find((l) => test(l)) ?? text.slice(0, 200);
}

export type InjectionRecord = { suspected: true; hash: string; source: "model" | "rules" };

/** Owner alert, rate-limited (1 per hour across all items). Never throws. */
export async function alertInjection(queue: "JOB_PREP" | "CV_AI", id: string, rec: InjectionRecord, now = new Date()) {
  try {
    const cutoff = new Date(now.getTime() - INJECTION_ALERT_EVERY_MS).toISOString();
    const moved = await prisma.appSetting.updateMany({ where: { key: INJECTION_ALERT_KEY, value: { lt: cutoff } }, data: { value: now.toISOString() } });
    let send = moved.count > 0;
    if (!send && !(await prisma.appSetting.findUnique({ where: { key: INJECTION_ALERT_KEY } }))) {
      await prisma.appSetting.create({ data: { key: INJECTION_ALERT_KEY, value: now.toISOString() } }).then(() => (send = true)).catch(() => undefined);
    }
    if (!send) return false;
    await sendOwnerAiAlert(
      "[SOJI App] AI: possible instructions in an input (monitoring)",
      `${queue} item ${id}: possible instructions to the model (${rec.source}, snippet hash ${rec.hash}). The result was still checked by the fact checks and processed. Details in /admin/app (account diagnostics). At most one such e-mail per hour.`,
    );
    return true;
  } catch {
    return false;
  }
}

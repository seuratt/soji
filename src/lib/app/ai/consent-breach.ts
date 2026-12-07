import { failJobPrep } from "@/lib/app/job-prep/service";
import { failRequest } from "@/lib/app/cv-ai/service";
import type { AiQueue } from "./cost";

/**
 * R4-L1 · a worker reported Codex runs for an item whose consent does not allow Codex (recordWorkerUsage answered
 * `breach`). The item is closed (FAILED "consent_breach": never requeued, never stored READY, never counted against the
 * person) and the breach is logged with ids only. The caller answers 403.
 */
export async function closeForConsentBreach(queue: AiQueue, id: string, where: string): Promise<void> {
  console.error("[app] ai CONSENT BREACH: Codex usage reported for an item without Codex consent", queue, id, where);
  if (queue === "JOB_PREP") await failJobPrep(id, "consent_breach", { retry: false });
  else await failRequest(id, "consent_breach", { retry: false });
}

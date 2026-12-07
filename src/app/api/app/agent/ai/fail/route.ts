import { NextResponse } from "next/server";
import { isAuthorizedAppAgent } from "@/lib/cv/agent-auth";
import { parseWorkerUsage } from "@/lib/app/ai/cost";
import { recordWorkerUsage } from "@/lib/app/ai/worker-ops";
import { failJobPrep } from "@/lib/app/job-prep/service";
import { failRequest } from "@/lib/app/cv-ai/service";
import { closeForConsentBreach } from "@/lib/app/ai/consent-breach";

export const dynamic = "force-dynamic";

/**
 * APP-556 · AI worker: an attempt that produced nothing to submit (refusal, output cut at max_tokens, provider error).
 * POST { queue: "JOB_PREP" | "CV_AI", id, reason, retry, again?, usage? } with "Authorization: Bearer APP_AGENT_API_KEY".
 * again → the server counts the attempt and answers `retry` (keep going now) or fails it at the limit; retry → back to the
 * queue until the third attempt; neither → FAILED now. FAILED never uses the person's allowance.
 * Codex provider: `free` → a technical failure (timeout, expired login, missing binary, the worker's own error): back to the
 * queue without using an attempt, up to MAX_FREE_RETRIES per item (then it counts like `retry`).
 */
export async function POST(req: Request) {
  if (!isAuthorizedAppAgent(req)) return new NextResponse(null, { status: 404 });
  const text = await req.text();
  if (text.length > 16_384) return NextResponse.json({ ok: false, error: "too large" }, { status: 413 });
  let body: { queue?: string; id?: string; reason?: string; retry?: boolean; again?: boolean; free?: boolean; usage?: unknown } | null = null;
  try {
    body = JSON.parse(text);
  } catch {
    body = null;
  }
  if (!body?.id || typeof body.id !== "string" || (body.queue !== "JOB_PREP" && body.queue !== "CV_AI")) {
    return NextResponse.json({ ok: false, error: "queue and id required" }, { status: 400 });
  }
  const reason = typeof body.reason === "string" ? body.reason.replace(/[^\w:.\- ]/g, "").slice(0, 120) : "worker_failure";
  // Usage first: it is recorded whatever the item's state (fix round 1, I2).
  const calls = parseWorkerUsage(body.usage);
  const u = await recordWorkerUsage(body.queue, body.id, calls);
  // R4-L1 · Codex usage without Codex consent: never requeued, the item is closed and the worker gets 403.
  if (u.breach) {
    await closeForConsentBreach(body.queue, body.id, "fail");
    return NextResponse.json({ ok: false, error: "consent" }, { status: 403 });
  }
  // R6-I1 · a report that carries a paid (non-Codex) call is never free: `free` is ignored and the failure counts like a
  // retry (the same rule as a paid call recorded earlier in this claim).
  const paidInReport = calls.some((c) => !c.model.startsWith("codex-"));
  const free = body.free === true && !paidInReport;
  const mode = { retry: body.retry === true || (body.free === true && paidInReport), again: body.again === true, free };
  const r = body.queue === "JOB_PREP" ? await failJobPrep(body.id, reason, mode) : await failRequest(body.id, reason, mode);
  // Logs: ids, reasons and status codes only.
  console.warn("[app] ai worker failure", body.queue, body.id, reason, r.status, r.state ?? "");
  return NextResponse.json(r, { status: r.status });
}

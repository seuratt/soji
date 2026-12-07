import { NextResponse } from "next/server";
import { isAuthorizedAppAgent } from "@/lib/cv/agent-auth";
import { parseWorkerUsage } from "@/lib/app/ai/cost";
import { recordWorkerUsage } from "@/lib/app/ai/worker-ops";
import { closeForConsentBreach } from "@/lib/app/ai/consent-breach";

export const dynamic = "force-dynamic";

/**
 * APP-556 fix round 1 (I2) · AI worker: record what one or more provider calls cost, right after each call and before the
 * result is submitted. POST { queue: "JOB_PREP" | "CV_AI", id, kind?, usage: [...] }. Recorded whatever the item's state.
 */
export async function POST(req: Request) {
  if (!isAuthorizedAppAgent(req)) return new NextResponse(null, { status: 404 });
  const text = await req.text();
  if (text.length > 16_384) return NextResponse.json({ ok: false, error: "too large" }, { status: 413 });
  let body: { queue?: string; id?: string; kind?: string; claimToken?: unknown; usage?: unknown } | null = null;
  try {
    body = JSON.parse(text);
  } catch {
    body = null;
  }
  if (!body?.id || typeof body.id !== "string" || (body.queue !== "JOB_PREP" && body.queue !== "CV_AI")) return NextResponse.json({ ok: false, error: "queue and id required" }, { status: 400 });
  // R3-I2: keyed by the claim token + call index; 404 unknown item, 403 bad token, 409 outside the claim's window.
  const r = await recordWorkerUsage(body.queue, body.id, parseWorkerUsage(body.usage), { claimToken: body.claimToken, kindHint: body.kind });
  if (r.breach) await closeForConsentBreach(body.queue, body.id, "usage");
  return NextResponse.json({ ok: r.status === 200, recorded: r.recorded }, { status: r.status });
}

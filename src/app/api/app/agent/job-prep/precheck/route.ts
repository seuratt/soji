import { NextResponse } from "next/server";
import { isAuthorizedAppAgent } from "@/lib/cv/agent-auth";
import { precheckJobPrepResult } from "@/lib/app/job-prep/service";
import { MAX_RESULT_BYTES } from "@/lib/cv/validate";

export const dynamic = "force-dynamic";

/**
 * APP-556 round 9 · AI worker: the deterministic checks of a job preparation result, with no change to the item. POST
 * { id, result } → 200 { ok, verifierInput } (then the worker runs the verifier and submits), 422 { issues }, 409, 410.
 */
export async function POST(req: Request) {
  if (!isAuthorizedAppAgent(req)) return new NextResponse(null, { status: 404 });
  const text = await req.text();
  if (text.length > MAX_RESULT_BYTES + 4096) return NextResponse.json({ ok: false, error: "too large" }, { status: 413 });
  let body: { id?: string; result?: unknown } | null = null;
  try {
    body = JSON.parse(text);
  } catch {
    body = null;
  }
  if (!body?.id || typeof body.id !== "string") return NextResponse.json({ ok: false, error: "id required" }, { status: 400 });
  const r = await precheckJobPrepResult(body.id, body.result);
  return NextResponse.json(r, { status: r.status });
}

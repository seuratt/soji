import { NextResponse } from "next/server";
import { isAuthorizedAppAgent } from "@/lib/cv/agent-auth";
import { storeResult } from "@/lib/app/cv-ai/service";
import { MAX_RESULT_BYTES } from "@/lib/cv/validate";
import { parseWorkerUsage } from "@/lib/app/ai/cost";
import { recordWorkerUsage } from "@/lib/app/ai/worker-ops";
import { closeForConsentBreach } from "@/lib/app/ai/consent-breach";

export const dynamic = "force-dynamic";

/** CV AI runner: hand in one result (spec CV IA §7.3/7.4). POST { id, result, usage? } — validated before anything is saved. `usage` (APP-556): provider calls not reported yet, recorded first (also on 409/410). */
export async function POST(req: Request) {
  if (!isAuthorizedAppAgent(req)) return new NextResponse(null, { status: 404 });
  const text = await req.text();
  if (text.length > MAX_RESULT_BYTES + 4096) return NextResponse.json({ ok: false, error: "too large" }, { status: 413 });
  let body: { id?: string; result?: unknown; usage?: unknown; verification?: unknown } | null = null;
  try {
    body = JSON.parse(text);
  } catch {
    body = null;
  }
  if (!body?.id || typeof body.id !== "string") return NextResponse.json({ ok: false, error: "id required" }, { status: 400 });
  const u = await recordWorkerUsage("CV_AI", body.id, parseWorkerUsage(body.usage));
  // R4-L1 · Codex usage without Codex consent: the result is NOT stored (never READY), the item is closed, 403.
  if (u.breach) {
    await closeForConsentBreach("CV_AI", body.id, "result");
    return NextResponse.json({ ok: false, error: "consent" }, { status: 403 });
  }
  // Round 9: the verifier's verdict (optional) goes along.
  const r = await storeResult(body.id, body.result, new Date(), body.verification);
  // Logs: ids and status codes only, never CV text (spec §11).
  if (!r.ok) console.warn("[app] cv ai result rejected", body.id, r.status, r.issues?.join(",") ?? "");
  return NextResponse.json(r, { status: r.status });
}

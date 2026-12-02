import { NextResponse } from "next/server";
import { isAuthorizedAppAgent } from "@/lib/cv/agent-auth";
import { storeJobPrepResult } from "@/lib/app/job-prep/service";
import { MAX_RESULT_BYTES } from "@/lib/cv/validate";
import { parseWorkerUsage } from "@/lib/app/ai/cost";

export const dynamic = "force-dynamic";

/** Job preparation runner: hand in one result. POST { id, result, usage? } — validated before anything is saved. `usage` (APP-556): the provider calls made for the item, stored for cost. */
export async function POST(req: Request) {
  if (!isAuthorizedAppAgent(req)) return new NextResponse(null, { status: 404 });
  const text = await req.text();
  if (text.length > MAX_RESULT_BYTES + 4096) return NextResponse.json({ ok: false, error: "too large" }, { status: 413 });
  let body: { id?: string; result?: unknown; usage?: unknown } | null = null;
  try {
    body = JSON.parse(text);
  } catch {
    body = null;
  }
  if (!body?.id || typeof body.id !== "string") return NextResponse.json({ ok: false, error: "id required" }, { status: 400 });
  const r = await storeJobPrepResult(body.id, body.result, new Date(), undefined, parseWorkerUsage(body.usage));
  // Logs: ids and status codes only, never CV or message text.
  if (!r.ok) console.warn("[app] job prep result rejected", body.id, r.status, r.issues?.join(",") ?? "");
  return NextResponse.json(r, { status: r.status });
}

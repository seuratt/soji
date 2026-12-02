import { NextResponse } from "next/server";
import { isAuthorizedAppAgent } from "@/lib/cv/agent-auth";
import { extendLease } from "@/lib/app/ai/worker-ops";

export const dynamic = "force-dynamic";

/** APP-556 fix round 1 (I5) · AI worker heartbeat: POST { queue, id } extends the lease 30 minutes; 409 when it is gone. */
export async function POST(req: Request) {
  if (!isAuthorizedAppAgent(req)) return new NextResponse(null, { status: 404 });
  const body = (await req.json().catch(() => null)) as { queue?: string; id?: string } | null;
  if (!body?.id || typeof body.id !== "string" || (body.queue !== "JOB_PREP" && body.queue !== "CV_AI")) return NextResponse.json({ ok: false, error: "queue and id required" }, { status: 400 });
  const r = await extendLease(body.queue, body.id);
  return NextResponse.json(r, { status: r.status });
}

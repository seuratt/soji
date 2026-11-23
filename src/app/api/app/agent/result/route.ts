import { NextResponse } from "next/server";
import { isAuthorizedAppAgent } from "@/lib/cv/agent-auth";
import { storeResult } from "@/lib/app/weekly/service";

export const dynamic = "force-dynamic";

/** Weekly Market Match runner: hand in one result (APP-202/203). POST { id, result } — validated before anything is saved. */
export async function POST(req: Request) {
  if (!isAuthorizedAppAgent(req)) return new NextResponse(null, { status: 404 });
  const body = (await req.json().catch(() => null)) as { id?: string; result?: unknown } | null;
  if (!body?.id || typeof body.id !== "string") return NextResponse.json({ ok: false, error: "id required" }, { status: 400 });
  const r = await storeResult(body.id, body.result, new Date());
  return NextResponse.json(r, { status: r.status });
}

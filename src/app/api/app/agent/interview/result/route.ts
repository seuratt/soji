import { NextResponse } from "next/server";
import { isAuthorizedAppAgent } from "@/lib/cv/agent-auth";
import { storeSimResult } from "@/lib/app/interview/service";

export const dynamic = "force-dynamic";

/** Interview simulator runner: hand in feedback. POST { id, feedback } — validated (one item per question) before saving. */
export async function POST(req: Request) {
  if (!isAuthorizedAppAgent(req)) return new NextResponse(null, { status: 404 });
  const body = (await req.json().catch(() => null)) as { id?: string; feedback?: unknown } | null;
  if (!body?.id || typeof body.id !== "string") return NextResponse.json({ ok: false, error: "id required" }, { status: 400 });
  const r = await storeSimResult(body.id, body.feedback, new Date());
  return NextResponse.json(r, { status: r.status });
}

import { NextResponse } from "next/server";
import { isAuthorizedCvAgent } from "@/lib/cv/agent-auth";
import { MAX_RESULT_BYTES } from "@/lib/cv/validate";
import { storeResult } from "@/lib/cv/queue";

export const dynamic = "force-dynamic";
const HEADERS = { "Cache-Control": "no-store" };

export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  if (!isAuthorizedCvAgent(req)) return new NextResponse(null, { status: 404 });
  const { id } = await ctx.params;
  if (!/^[a-z0-9]{20,40}$/.test(id)) return new NextResponse(null, { status: 404 });
  const raw = await req.text();
  if (Buffer.byteLength(raw) > MAX_RESULT_BYTES) return NextResponse.json({ error: "too_large" }, { status: 413, headers: HEADERS });
  let body: unknown;
  try {
    body = JSON.parse(raw);
  } catch {
    return NextResponse.json({ error: "invalid_json" }, { status: 422, headers: HEADERS });
  }
  const res = await storeResult(id, body);
  return NextResponse.json({ ok: res.ok, checks: res.checks.filter((c) => !c.ok).map((c) => ({ id: c.id, detail: c.detail })) }, { status: res.status, headers: HEADERS });
}

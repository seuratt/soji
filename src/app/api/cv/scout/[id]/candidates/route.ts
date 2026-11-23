import { NextResponse } from "next/server";
import { isAuthorizedCvScout } from "@/lib/cv/agent-auth";
import { ScoutCandidates } from "@/lib/cv/market/scout-intake";
import { receiveScout } from "@/lib/cv/scout-queue";
import { getCvSettings } from "@/lib/cv/settings";

export const dynamic = "force-dynamic";
export const maxDuration = 120;
const HEADERS = { "Cache-Control": "no-store" };
const MAX_BYTES = 32 * 1024;

/** The scout hands in role addresses. The server reads every page itself and applies its own rules: nothing else the scout says is kept. */
export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  if (!isAuthorizedCvScout(req)) return new NextResponse(null, { status: 404 });
  if (!(await getCvSettings()).scoutEnabled) return new NextResponse(null, { status: 404 });
  const { id } = await ctx.params;
  if (!/^[a-z0-9]{20,40}$/.test(id)) return new NextResponse(null, { status: 404 });
  const raw = await req.text();
  if (Buffer.byteLength(raw) > MAX_BYTES) return NextResponse.json({ error: "too_large" }, { status: 413, headers: HEADERS });
  let body: unknown;
  try {
    body = JSON.parse(raw);
  } catch {
    return NextResponse.json({ error: "invalid_json" }, { status: 422, headers: HEADERS });
  }
  const parsed = ScoutCandidates.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: "invalid_candidates" }, { status: 422, headers: HEADERS });
  const res = await receiveScout(id, parsed.data.candidates);
  return NextResponse.json({ ok: res.ok, added: res.added ?? 0, rejected: res.rejected ?? {} }, { status: res.status, headers: HEADERS });
}

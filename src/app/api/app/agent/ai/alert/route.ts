import { NextResponse } from "next/server";
import { isAuthorizedAppAgent } from "@/lib/cv/agent-auth";
import { sendOwnerAiAlert } from "@/lib/app/ai/cost";

export const dynamic = "force-dynamic";

/**
 * APP-556 fix round 1 (I8) · called by the VPS when the AI worker stops (rejected key, crash loop): e-mails the owner through
 * the existing transactional adapter. POST { reason, unit? }. Only short, cleaned text is accepted (never logs or keys).
 */
export async function POST(req: Request) {
  if (!isAuthorizedAppAgent(req)) return new NextResponse(null, { status: 404 });
  const body = (await req.json().catch(() => null)) as { reason?: string; unit?: string } | null;
  const clean = (s: unknown, n: number) => (typeof s === "string" ? s.replace(/[^\w:.@\- ]/g, "").slice(0, n) : "");
  await sendOwnerAiAlert("[SOJI App] The AI worker stopped", `The AI worker on the VPS stopped (${clean(body?.reason, 120) || "unknown reason"}${body?.unit ? `, unit ${clean(body.unit, 60)}` : ""}). Queued AI requests wait and nobody is charged. Check: journalctl -u soji-ai-worker -n 100`);
  return NextResponse.json({ ok: true });
}

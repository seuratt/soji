import { NextResponse } from "next/server";
import { isAuthorizedAppAgent } from "@/lib/cv/agent-auth";
import { claim } from "@/lib/app/cv-ai/service";
import { parseClaimOffer } from "@/lib/app/ai/routing";

export const dynamic = "force-dynamic";

/**
 * CV AI runner: take work (spec CV IA §7.2). POST { limit?: 1–5 } with "Authorization: Bearer APP_AGENT_API_KEY".
 * Answers 404 to anything without the key. Empty list while `cv_ai_enabled` is off. Contract: soji-app/CV_AI_CONTRACT.md.
 * Codex provider: optional `providers` and `holdCodex`, as in the job-prep claim (routing.ts).
 */
export async function POST(req: Request) {
  if (!isAuthorizedAppAgent(req)) return new NextResponse(null, { status: 404 });
  const body = (await req.json().catch(() => ({}))) as { limit?: number };
  const items = await claim(Number(body.limit) || 3, new Date(), parseClaimOffer(body));
  return NextResponse.json({ items });
}

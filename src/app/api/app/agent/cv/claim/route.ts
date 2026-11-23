import { NextResponse } from "next/server";
import { isAuthorizedAppAgent } from "@/lib/cv/agent-auth";
import { claim } from "@/lib/app/cv-ai/service";

export const dynamic = "force-dynamic";

/**
 * CV AI runner: take work (spec CV IA §7.2). POST { limit?: 1–5 } with "Authorization: Bearer APP_AGENT_API_KEY".
 * Answers 404 to anything without the key. Empty list while `cv_ai_enabled` is off. Contract: soji-app/CV_AI_CONTRACT.md.
 */
export async function POST(req: Request) {
  if (!isAuthorizedAppAgent(req)) return new NextResponse(null, { status: 404 });
  const body = (await req.json().catch(() => ({}))) as { limit?: number };
  const items = await claim(Number(body.limit) || 3, new Date());
  return NextResponse.json({ items });
}

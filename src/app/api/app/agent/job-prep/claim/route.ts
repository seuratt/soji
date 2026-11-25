import { NextResponse } from "next/server";
import { isAuthorizedAppAgent } from "@/lib/cv/agent-auth";
import { claimJobPreps } from "@/lib/app/job-prep/service";

export const dynamic = "force-dynamic";

/**
 * Job preparation runner (Claude routine): take work. POST { limit?: 1–5 } with "Authorization: Bearer APP_AGENT_API_KEY".
 * Answers 404 without the key; an empty list while `job_prep_enabled` is off. Contract: soji-studio/soji-job-prep/ROUTINE.md.
 */
export async function POST(req: Request) {
  if (!isAuthorizedAppAgent(req)) return new NextResponse(null, { status: 404 });
  const body = (await req.json().catch(() => ({}))) as { limit?: number };
  return NextResponse.json({ items: await claimJobPreps(Number(body.limit) || 3) });
}

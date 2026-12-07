import { NextResponse } from "next/server";
import { isAuthorizedAppAgent } from "@/lib/cv/agent-auth";
import { claimJobPreps } from "@/lib/app/job-prep/service";
import { parseClaimOffer } from "@/lib/app/ai/routing";

export const dynamic = "force-dynamic";

/**
 * Job preparation runner (Claude routine): take work. POST { limit?: 1–5 } with "Authorization: Bearer APP_AGENT_API_KEY".
 * Answers 404 without the key; an empty list while `job_prep_enabled` is off. Contract: soji-studio/soji-job-prep/ROUTINE.md.
 * Codex provider: optional `providers` (["codex","anthropic"]) and `holdCodex` say what the worker can run now; without
 * them the worker is the Claude-only one (routing.ts). Each item comes back with its allowed `providers`.
 */
export async function POST(req: Request) {
  if (!isAuthorizedAppAgent(req)) return new NextResponse(null, { status: 404 });
  const body = (await req.json().catch(() => ({}))) as { limit?: number };
  return NextResponse.json({ items: await claimJobPreps(Number(body.limit) || 3, new Date(), parseClaimOffer(body)) });
}

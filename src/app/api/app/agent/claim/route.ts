import { NextResponse } from "next/server";
import { isAuthorizedAppAgent } from "@/lib/cv/agent-auth";
import { claim } from "@/lib/app/weekly/service";

export const dynamic = "force-dynamic";

/**
 * Weekly Market Match runner: take work (APP-202). POST { limit?: 1–10 } with "Authorization: Bearer APP_AGENT_API_KEY".
 * Answers 404 to anything without the key (the endpoint does not reveal itself). Contract: soji-app/AGENT_CONTRACT.md.
 */
export async function POST(req: Request) {
  if (!isAuthorizedAppAgent(req)) return new NextResponse(null, { status: 404 });
  const body = (await req.json().catch(() => ({}))) as { limit?: number };
  const items = await claim(Number(body.limit) || 5, new Date());
  return NextResponse.json({ items });
}

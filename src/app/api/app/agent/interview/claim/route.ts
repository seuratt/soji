import { NextResponse } from "next/server";
import { isAuthorizedAppAgent } from "@/lib/cv/agent-auth";
import { claimSims } from "@/lib/app/interview/service";

export const dynamic = "force-dynamic";

/** Interview simulator runner: take work (spec 2026-11-18 §6). Same key and 404 behaviour as the Market Match runner. */
export async function POST(req: Request) {
  if (!isAuthorizedAppAgent(req)) return new NextResponse(null, { status: 404 });
  const body = (await req.json().catch(() => ({}))) as { limit?: number };
  return NextResponse.json({ items: await claimSims(Number(body.limit) || 3, new Date()) });
}

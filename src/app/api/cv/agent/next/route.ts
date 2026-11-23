import { NextResponse } from "next/server";
import { isAuthorizedCvAgent } from "@/lib/cv/agent-auth";
import { claimNext } from "@/lib/cv/queue";

export const dynamic = "force-dynamic";
const HEADERS = { "Cache-Control": "no-store" };

/** The runner asks for work. Redacted text only; the lease makes sure two runners never get the same CV. */
export async function GET(req: Request) {
  if (!isAuthorizedCvAgent(req)) return new NextResponse(null, { status: 404 });
  const limit = Number(new URL(req.url).searchParams.get("limit") ?? "1");
  const items = await claimNext(Number.isFinite(limit) ? limit : 1);
  return NextResponse.json({ items }, { headers: HEADERS });
}

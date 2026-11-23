import { NextResponse } from "next/server";
import { isAuthorizedCvScout } from "@/lib/cv/agent-auth";
import { claimScout } from "@/lib/cv/scout-queue";
import { getCvSettings } from "@/lib/cv/settings";

export const dynamic = "force-dynamic";
const HEADERS = { "Cache-Control": "no-store" };

/** The scout asks for a search round. It gets what to look for (kind of work, places, languages): never text from a CV. */
export async function GET(req: Request) {
  if (!isAuthorizedCvScout(req)) return new NextResponse(null, { status: 404 });
  if (!(await getCvSettings()).scoutEnabled) return NextResponse.json({ items: [] }, { headers: HEADERS });
  const limit = Number(new URL(req.url).searchParams.get("limit") ?? "1");
  return NextResponse.json({ items: await claimScout(Number.isFinite(limit) ? limit : 1) }, { headers: HEADERS });
}

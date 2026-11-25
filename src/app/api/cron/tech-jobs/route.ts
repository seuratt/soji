import { NextResponse } from "next/server";
import { cronSecretOk } from "@/lib/cron-auth";
import { crawlSlice } from "@/lib/tech-jobs/crawl";

export const dynamic = "force-dynamic";
export const maxDuration = 120;

/**
 * Tech & Startups crawl, one slice per call (80 s budget; Hostinger crons stop at 100 s). Schedule a few calls in a row twice a
 * day, e.g. "0,10,20 6,18 * * *": each call continues where the previous stopped.
 */
async function handle(req: Request) {
  if (!cronSecretOk(req.headers.get("x-cron-secret"), process.env.CRON_SECRET)) return new NextResponse(null, { status: 404 });
  try {
    return NextResponse.json({ ok: true, sources: await crawlSlice() });
  } catch {
    console.error("[tech-jobs] crawl failed");
    return NextResponse.json({ ok: false }, { status: 503 });
  }
}

export const GET = handle;
export const POST = handle;

import { NextResponse } from "next/server";
import { cronSecretOk } from "@/lib/cron-auth";
import { workdaySlice } from "@/lib/tech-jobs/workday/sync";

export const dynamic = "force-dynamic";
export const maxDuration = 120;

/**
 * Workday roles for Tech & Startups, one slice per call (80 s budget; Hostinger crons stop at 100 s). Run at night when the
 * other crawl is idle, e.g. "0,10,20,30,40,50 1,2 * * *" (12 slices): the list of every site is read every 2 days, new roles'
 * details and the confirmations of roles that left are done in the same slices.
 */
async function handle(req: Request) {
  if (!cronSecretOk(req.headers.get("x-cron-secret"), process.env.CRON_SECRET)) return new NextResponse(null, { status: 404 });
  try {
    return NextResponse.json({ ok: true, workday: await workdaySlice() });
  } catch (e) {
    console.error("[tech-workday] slice failed", e instanceof Error ? e.message : "error");
    return NextResponse.json({ ok: false }, { status: 503 });
  }
}

export const GET = handle;
export const POST = handle;

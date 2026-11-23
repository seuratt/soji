import { NextResponse } from "next/server";
import { cronSecretOk } from "@/lib/cron-auth";
import { jobsMirrorEnabled, syncJobsMirror } from "@/lib/jobs-mirror";

export const dynamic = "force-dynamic";
export const maxDuration = 120;

async function handle(req: Request) {
  if (!cronSecretOk(req.headers.get("x-cron-secret"), process.env.CRON_SECRET) || !jobsMirrorEnabled()) {
    return new NextResponse(null, { status: 404 });
  }
  try {
    return NextResponse.json({ ok: true, ...(await syncJobsMirror()) });
  } catch {
    console.error("[jobs-mirror] reconciliation failed");
    return NextResponse.json({ ok: false }, { status: 503 });
  }
}

export const GET = handle;
export const POST = handle;

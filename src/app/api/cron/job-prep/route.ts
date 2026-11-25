import { NextResponse } from "next/server";
import { cronSecretOk } from "@/lib/cron-auth";
import { getAppSettings } from "@/lib/app/settings";
import { runQueuedJobPreps } from "@/lib/app/job-prep/service";

export const dynamic = "force-dynamic";

/** Job preparations left in the queue (no API key at the time, a transient error, a restart). Every 5 minutes. */
async function handle(req: Request) {
  if (!cronSecretOk(req.headers.get("x-cron-secret"), process.env.CRON_SECRET)) return new NextResponse(null, { status: 404 });
  if (!(await getAppSettings()).enabled) return NextResponse.json({ ok: true, ran: 0, note: "app off" });
  return NextResponse.json({ ok: true, ...(await runQueuedJobPreps()) });
}

export const GET = handle;
export const POST = handle;

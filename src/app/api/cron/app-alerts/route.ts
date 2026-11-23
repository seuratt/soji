import { NextResponse } from "next/server";
import { cronSecretOk } from "@/lib/cron-auth";
import { getAppSettings } from "@/lib/app/settings";
import { runJobAlerts } from "@/lib/app/alerts-run";

export const dynamic = "force-dynamic";

/** Daily job alerts (APP-081), ~08:00 Lisbon. "Instant" alerts run in /api/cron/application-emails every 10 minutes. */
async function handle(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (!cronSecretOk(req.headers.get("x-cron-secret"), secret)) return new NextResponse(null, { status: 404 });
  if (!(await getAppSettings()).enabled) return NextResponse.json({ ok: true, sent: 0, note: "app off" });
  return NextResponse.json({ ok: true, ...(await runJobAlerts()) });
}

export const GET = handle;
export const POST = handle;

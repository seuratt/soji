import { NextResponse } from "next/server";
import { cronSecretOk } from "@/lib/cron-auth";
import { getAppSettings } from "@/lib/app/settings";
import { queueWeek } from "@/lib/app/weekly/service";
import { deliverReady, notifyLate } from "@/lib/app/weekly/deliver";
import { lisbonClock } from "@/lib/app/weekly/core";

export const dynamic = "force-dynamic";

/**
 * Weekly Market Match clock (APP-201/206). Call every 15 minutes with x-cron-secret.
 * - Sunday from 18:00 Lisbon: queue next Monday's matches (idempotent).
 * - Every call: deliver what is READY and due (Monday 08:00; trial first matches at once).
 * - Monday from 12:00: one "late" e-mail per match not ready + one owner alert.
 * ?task=queue|deliver|late forces one step (tests, manual runs). No-op while the app is off.
 */
async function handle(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (!cronSecretOk(req.headers.get("x-cron-secret"), secret)) return new NextResponse(null, { status: 404 });
  if (!(await getAppSettings()).enabled) return NextResponse.json({ ok: true, note: "app off" });
  const now = new Date();
  const task = new URL(req.url).searchParams.get("task");
  const { hour, weekday } = lisbonClock(now);
  const out: Record<string, unknown> = {};
  if (task === "queue" || (!task && weekday === 0 && hour >= 18)) out.queue = await queueWeek(now);
  if (!task || task === "deliver") out.deliver = await deliverReady(now);
  if (!task || task === "late") out.late = await notifyLate(now);
  return NextResponse.json({ ok: true, ...out });
}

export const GET = handle;
export const POST = handle;

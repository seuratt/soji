import { NextResponse } from "next/server";
import { cronSecretOk } from "@/lib/cron-auth";
import { getAppSettings } from "@/lib/app/settings";
import { deliverReady } from "@/lib/app/weekly/deliver";
import { sendForYouDigests } from "@/lib/app/weekly/for-you";

export const dynamic = "force-dynamic";

/**
 * Weekly clock. Call every 15 minutes with x-cron-secret.
 * - Monday from 08:00 Lisbon: "For you", the 10 best fits of the week without AI, in the bell and by e-mail (audit 2026-11-25
 *   step 5; the AI Market Match is no longer queued, AI preparation is per role and on request).
 * - Every call: deliver any Market Match still READY from before the change.
 * ?task=foryou|deliver forces one step (tests, manual runs). No-op while the app is off.
 */
async function handle(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (!cronSecretOk(req.headers.get("x-cron-secret"), secret)) return new NextResponse(null, { status: 404 });
  if (!(await getAppSettings()).enabled) return NextResponse.json({ ok: true, note: "app off" });
  const now = new Date();
  const task = new URL(req.url).searchParams.get("task");
  const out: Record<string, unknown> = {};
  if (!task || task === "foryou") out.forYou = await sendForYouDigests(now, { force: task === "foryou" });
  if (!task || task === "deliver") out.deliver = await deliverReady(now);
  return NextResponse.json({ ok: true, ...out });
}

export const GET = handle;
export const POST = handle;

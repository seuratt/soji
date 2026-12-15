import { NextResponse } from "next/server";
import { cronSecretOk } from "@/lib/cron-auth";
import { getAppSettings } from "@/lib/app/settings";
import { computePeerStats, runLeagueWeek } from "@/lib/app/gamification/phase2-service";
import { processInvites } from "@/lib/app/invites/service";
import { getAppStripe } from "@/lib/app/stripe-app";
import { lisbonClock } from "@/lib/app/weekly/core";

export const dynamic = "force-dynamic";

/**
 * APP-554 phase 2 · weekly game clock. Call hourly with x-cron-secret.
 * - Leagues (only with the gamification switch not off): from Monday 12:00 UTC (every time zone's Sunday has ended),
 *   close earlier weeks' leagues (frozen standings, tiers move) and place this week's members. Idempotent and resumable.
 * - Anonymous comparison (only with `gamification_peers` on): Monday from 03:00 Lisbon, rebuild the k ≥ 20 snapshot.
 * - Invites (only with `app_invites` and billing on): daily at 04:00 Lisbon, deferred invites decided again, kept months
 *   applied for inviters who now pay, voided months removed from renewals (spec ESPECIFICACAO_CONVITES_2026-12-07).
 * - Renewal-date extensions left PENDING > 1 h (billing on): daily at 04:00, re-driven or made VOID (APP-555).
 * - Avi push (only with `avi_push` on and the VAPID keys set): every hour, the daily reminder push (docs/AVI_FASE5_VOZ.md).
 * ?task=league|peers|invites|extensions|push forces one step (tests, manual runs). No-op while the app is off.
 */
async function handle(req: Request) {
  if (!cronSecretOk(req.headers.get("x-cron-secret"), process.env.CRON_SECRET)) return new NextResponse(null, { status: 404 });
  const s = await getAppSettings();
  if (!s.enabled) return NextResponse.json({ ok: true, note: "app off" });
  const now = new Date();
  const task = new URL(req.url).searchParams.get("task");
  const { weekday, hour } = lisbonClock(now);
  const out: Record<string, unknown> = {};
  // Each step runs on its own: a failing step is logged and reported, the others still run (APP-555 round 4).
  const step = async (name: string, run: () => Promise<unknown>) => {
    try {
      out[name] = await run();
    } catch (e) {
      console.error(`[app-game] ${name} failed`, e instanceof Error ? e.message : e);
      out[name] = { error: e instanceof Error ? e.message.slice(0, 200) : "failed" };
    }
  };
  if (s.gamification !== "off" && (!task || task === "league")) await step("league", () => runLeagueWeek(now));
  if (s.gamificationPeers && (task === "peers" || (!task && weekday === 1 && hour >= 3))) await step("peers", () => computePeerStats(now));
  // Invites (own switch + billing, independent of the game). Daily, 04:00.
  if (s.appInvites && s.billingEnabled && (task === "invites" || (!task && hour === 4))) {
    await step("invites", () => processInvites(now, { stripe: getAppStripe() as unknown as import("@/lib/app/subscription-extensions").ExtStripe | null, settings: s }));
  }
  // APP-555 r3 · renewal-date extensions left PENDING > 1 h: re-driven or made VOID. Daily, 04:00 (billing on).
  if (s.billingEnabled && (task === "extensions" || (!task && hour === 4))) {
    await step("extensions", async () => {
      const { reconcilePendingExtensions } = await import("@/lib/app/extension-reconcile");
      return reconcilePendingExtensions(getAppStripe() as unknown as import("@/lib/app/subscription-extensions").ExtStripe | null, now);
    });
  }
  // Avi fase 5 · daily reminder push (own switch + VAPID keys; 1 a day per person, never 22:00–08:00 in their zone). Hourly.
  if (s.aviPush && (!task || task === "push")) {
    await step("push", async () => {
      const { runPushReminders } = await import("@/lib/app/avi/push-server");
      return runPushReminders(now, 500, s);
    });
  }
  return NextResponse.json({ ok: true, ...out });
}

export const GET = handle;
export const POST = handle;

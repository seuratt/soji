import { NextResponse } from "next/server";
import { cronSecretOk } from "@/lib/cron-auth";
import { getAppSettings } from "@/lib/app/settings";
import { computePeerStats, processReferrals, runLeagueWeek } from "@/lib/app/gamification/phase2-service";
import { getAppStripe } from "@/lib/app/stripe-app";
import { lisbonClock } from "@/lib/app/weekly/core";

export const dynamic = "force-dynamic";

/**
 * APP-554 phase 2 · weekly game clock. Call hourly with x-cron-secret.
 * - Leagues (only with the gamification switch not off): from Monday 12:00 UTC (every time zone's Sunday has ended),
 *   close earlier weeks' leagues (frozen standings, tiers move) and place this week's members. Idempotent and resumable.
 * - Anonymous comparison (only with `gamification_peers` on): Monday from 03:00 Lisbon, rebuild the k ≥ 20 snapshot.
 * - Invites (only with `gamification_invites` and billing on): daily at 04:00 Lisbon, decide pending and deferred invites.
 * - Renewal-date extensions left PENDING > 1 h (billing on): daily at 04:00, re-driven or made VOID (APP-555).
 * ?task=league|peers|invites|extensions forces one step (tests, manual runs). No-op while the app is off.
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
  // Invites (switch + billing): pending ones whose activity arrived, deferred ones whose running grant ended. Daily, 04:00.
  if (s.gamificationInvites && s.billingEnabled && (task === "invites" || (!task && hour === 4))) await step("invites", () => processReferrals(now, { stripe: getAppStripe(), settings: s }));
  // APP-555 r3 · renewal-date extensions left PENDING > 1 h: re-driven or made VOID. Daily, 04:00 (billing on).
  if (s.billingEnabled && (task === "extensions" || (!task && hour === 4))) {
    await step("extensions", async () => {
      const { reconcilePendingExtensions } = await import("@/lib/app/extension-reconcile");
      return reconcilePendingExtensions(getAppStripe() as unknown as import("@/lib/app/subscription-extensions").ExtStripe | null, now);
    });
  }
  return NextResponse.json({ ok: true, ...out });
}

export const GET = handle;
export const POST = handle;

import { NextResponse } from "next/server";
import { cronSecretOk } from "@/lib/cron-auth";
import { getAppSettings } from "@/lib/app/settings";
import { computePeerStats, runLeagueWeek } from "@/lib/app/gamification/phase2-service";
import { lisbonClock } from "@/lib/app/weekly/core";

export const dynamic = "force-dynamic";

/**
 * APP-554 phase 2 · weekly game clock. Call hourly with x-cron-secret.
 * - Leagues (only with the gamification switch not off): from Monday 00:00 Europe/Lisbon, close last week's leagues
 *   (frozen standings, tiers move) and place this week's members. Idempotent, so every call after that is a no-op.
 * - Anonymous comparison (only with `gamification_peers` on): Monday from 03:00 Lisbon, rebuild the k ≥ 20 snapshot.
 * ?task=league|peers forces one step (tests, manual runs). No-op while the app is off.
 */
async function handle(req: Request) {
  if (!cronSecretOk(req.headers.get("x-cron-secret"), process.env.CRON_SECRET)) return new NextResponse(null, { status: 404 });
  const s = await getAppSettings();
  if (!s.enabled) return NextResponse.json({ ok: true, note: "app off" });
  const now = new Date();
  const task = new URL(req.url).searchParams.get("task");
  const { weekday, hour } = lisbonClock(now);
  const out: Record<string, unknown> = {};
  if (s.gamification !== "off" && (!task || task === "league")) out.league = await runLeagueWeek(now);
  if (s.gamificationPeers && (task === "peers" || (!task && weekday === 1 && hour >= 3))) out.peers = await computePeerStats(now);
  return NextResponse.json({ ok: true, ...out });
}

export const GET = handle;
export const POST = handle;

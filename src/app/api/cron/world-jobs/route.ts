import { NextResponse } from "next/server";
import { cronSecretOk } from "@/lib/cron-auth";
import { worldEnabled } from "@/lib/world/db";
import { mirrorRemote } from "@/lib/world/mirror";
import { worldWorkdaySlice } from "@/lib/world/workday";
import { backfillWorldSignalsFor } from "@/lib/world/signals";
import { warmWorldPayMarkets } from "@/lib/world/pay-market";
import { usajobsSlice } from "@/lib/world/usajobs";
import { workableSlice } from "@/lib/world/workable";
import { warmWorldCounts, worldFacetCounts } from "@/lib/world/queries";
import { worldOnVps } from "@/lib/world/store";

export const dynamic = "force-dynamic";
export const maxDuration = 120;

/**
 * Worldwide Jobs, one slice per call (80 s; Hostinger crons stop at 100 s): Tech & Startups' remote roles mirrored as short
 * entries, a few seconds of signal backfill (signals.ts), a USAJOBS slice, then Workday (full lists every 2 days, details of new postings, confirmations of postings that left). Greenhouse,
 * Lever and Ashby come from the Tech & Startups crawl itself (/api/cron/tech-jobs), which reads every work mode.
 */
async function handle(req: Request) {
  if (!cronSecretOk(req.headers.get("x-cron-secret"), process.env.CRON_SECRET)) return new NextResponse(null, { status: 404 });
  if (!worldEnabled()) return NextResponse.json({ ok: false, reason: "WORLD_DATABASE_URL not set" }, { status: 503 });
  const start = Date.now();
  // 2026-12-17: each source on its own. One failing step (a USAJOBS count over the time limit, every call since 12-01) used
  // to abort the call before Workable and Workday ran; now it is logged and the next source still runs.
  const step = async <T,>(name: string, run: () => Promise<T>): Promise<T | "failed"> => {
    try {
      return await run();
    } catch (e) {
      console.error(`[world-jobs] ${name} failed`, e instanceof Error ? e.message.slice(0, 200) : "error");
      return "failed";
    }
  };
  try {
    const mirror = await step("mirror", () => mirrorRemote());
    // Visa, pay and office days for rows stored before those signals (or by an older extractor): up to 15 s per call until done.
    const signals = await step("signals", () => backfillWorldSignalsFor(15_000));
    // USAJOBS (U.S. federal roles, usajobs.ts): up to 20 s per call while a pass runs, a no-op between passes.
    const usajobs = await step("usajobs", () => usajobsSlice(20_000));
    // Jobs by Workable (workable.ts): at most PAGES_PER_SLICE pages per call (a fixed, slow pace), paused after a 429.
    const workable = await step("workable", () => workableSlice(30_000));
    const workday = await step("workday", () => worldWorkdaySlice(Math.max(20_000, 80_000 - (Date.now() - start))));
    // Pay-against-the-market medians rebuilt here, off the role pages' request path (QA final F-15).
    // On the VPS store (millions of rows) the VPS snapshot script does both (scripts/world-snapshots.ts): here they held the
    // shared pool for minutes and other pages timed out (2026-12-01, /llms.txt).
    const vps = worldOnVps();
    const markets = vps ? "vps" : await warmWorldPayMarkets();
    // List counts and filter menus refreshed here, so at millions of roles no visitor waits for a COUNT (queries.ts).
    const counts = vps ? "vps" : await warmWorldCounts((await worldFacetCounts()).country.slice(0, 20).map((c) => c.code));
    return NextResponse.json({ ok: true, mirror, signals, usajobs, workable, workday, markets, counts });
  } catch (e) {
    console.error("[world-jobs] slice failed", e instanceof Error ? e.message.slice(0, 200) : "error");
    return NextResponse.json({ ok: false }, { status: 503 });
  }
}

export const GET = handle;
export const POST = handle;

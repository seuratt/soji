import { NextResponse } from "next/server";
import { countryFromHeaders } from "@/lib/page-hit";
import { trustedClientIp } from "@/lib/client-ip";
import { createRateLimiter } from "@/lib/rate-limit";
import { getCvSettings } from "@/lib/cv/settings";
import { getTechSettings } from "@/lib/tech-jobs/settings";
import { loadCardJob } from "@/lib/job-match/server";
import { handleMatch, type MatchLimits } from "@/lib/job-match/handle";
import { toCvFit } from "@/lib/job-match/cvfit";

export const dynamic = "force-dynamic";

// Personal answer: never kept by a shared cache.
const PRIVATE = { "cache-control": "private, no-store" };
// Own buckets (lib/rate-limit.ts, per sender, in memory), the same ceilings as the match card's route.
const limits: MatchLimits = {
  probes: createRateLimiter({ limit: 30, windowMs: 60_000 }),
  checks: createRateLimiter({ limit: 10, windowMs: 60_000, globalLimit: 60 }),
  files: createRateLimiter({ limit: 4, windowMs: 60_000, globalLimit: 20 }),
};

/**
 * "Ver como o meu CV encaixa nesta vaga" modal on the public job page (lib/job-match/cvfit.ts). Same rule-based check as the
 * match card (/api/jobs/match → lib/job-match/handle.ts: no AI), served while the free CV check is on (cv_review_enabled, the
 * switch that shows the button). The CV is read in memory for this answer only: not written to the database, a file or a log,
 * not sent back, not cached. The free answer carries the level and up to 3 gaps, never the %.
 */
export async function POST(req: Request) {
  const { status, body } = await handleMatch(req.headers, () => req.formData(), {
    enabled: async () => (await getCvSettings()).enabled,
    techOn: async () => (await getTechSettings()).publicOn,
    sender: trustedClientIp,
    geo: countryFromHeaders,
    loadJob: loadCardJob,
    // No "X more jobs" line in this modal: skip the pool read.
    pool: async () => null,
    extractor: async () => {
      const { extractFile, extractPasted } = await import("@/lib/cv/extract");
      return { extractFile: async (bytes) => (await extractFile(bytes)).result, extractPasted };
    },
    done: async () => {},
    limits,
  });
  return NextResponse.json(toCvFit(body), { status, headers: PRIVATE });
}

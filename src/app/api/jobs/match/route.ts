import { NextResponse } from "next/server";
import { feedLocale } from "@/lib/feed";
import { countryFromHeaders } from "@/lib/page-hit";
import { trustedClientIp } from "@/lib/client-ip";
import { createRateLimiter } from "@/lib/rate-limit";
import { getTechSettings } from "@/lib/tech-jobs/settings";
import { jobMatchEnabled } from "@/lib/job-match/settings";
import { loadCardJob, proPool } from "@/lib/job-match/server";
import { countMatchEvent } from "@/lib/job-match/events";
import { handleMatch, type MatchLimits } from "@/lib/job-match/handle";

export const dynamic = "force-dynamic";

// Personal answer: never kept by a shared cache.
const PRIVATE = { "cache-control": "private, no-store" };
// lib/rate-limit.ts: per sender, in memory only; the order in which they are spent is in lib/job-match/handle.ts.
const limits: MatchLimits = {
  probes: createRateLimiter({ limit: 30, windowMs: 60_000 }),
  checks: createRateLimiter({ limit: 10, windowMs: 60_000, globalLimit: 60 }),
  // Reading a PDF/Word file is the expensive part (CPU on a shared host): its own, lower ceiling.
  files: createRateLimiter({ limit: 4, windowMs: 60_000, globalLimit: 20 }),
};

/**
 * "Your match with this job" (switch job_match_card). The CV (pasted text or a PDF/Word file) is read in memory for this answer
 * only: it is not written to the database, a file or a log, and the response is not cached. The country is the one picked in
 * the card, else the host's geo header, for this answer only.
 * Production note: the per-visitor limits key on trustedClientIp, which reads the first X-Forwarded-For value unless
 * CLIENT_IP_HEADER or TRUSTED_PROXY_HOPS is set (lib/client-ip.ts). Set one before switching the card on.
 */
export async function POST(req: Request) {
  const { status, body } = await handleMatch(req.headers, () => req.formData(), {
    enabled: jobMatchEnabled,
    techOn: async () => (await getTechSettings()).publicOn,
    sender: trustedClientIp,
    geo: countryFromHeaders,
    loadJob: loadCardJob,
    pool: proPool,
    extractor: async () => {
      const { extractFile, extractPasted } = await import("@/lib/cv/extract");
      return { extractFile: async (bytes) => (await extractFile(bytes)).result, extractPasted };
    },
    done: (locale) => countMatchEvent("match_done", feedLocale(locale)),
    limits,
  });
  return NextResponse.json(body, { status, headers: PRIVATE });
}

import { trustedClientIp } from "@/lib/client-ip";
import { isBot } from "@/lib/page-hit";
import { createRateLimiter } from "@/lib/rate-limit";
import { countMatchEvent, isMatchEvent } from "@/lib/job-match/events";
import { jobMatchEnabled } from "@/lib/job-match/settings";
import { sameSite } from "@/lib/job-match/request";

export const dynamic = "force-dynamic";

const limiter = createRateLimiter({ limit: 30, windowMs: 60_000, globalLimit: 2000 });

/** Counts one match-card event (allow-list only). Always 204: nothing is revealed and a page never sees an error. */
export async function POST(req: Request) {
  const done = new Response(null, { status: 204 });
  try {
    if (isBot(req.headers.get("user-agent")) || !sameSite(req.headers) || !(await jobMatchEnabled())) return done;
    const text = await req.text();
    if (text.length > 200) return done;
    const body = JSON.parse(text) as { ev?: unknown; l?: unknown };
    // match_done is counted by the match route itself, only for real results.
    if (!isMatchEvent(body.ev) || body.ev === "match_done") return done;
    if (!limiter.check(trustedClientIp(req.headers)).ok) return done;
    await countMatchEvent(body.ev, String(body.l ?? ""));
  } catch {
    /* counting must never break a page */
  }
  return done;
}

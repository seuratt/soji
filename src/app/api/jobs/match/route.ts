import { NextResponse } from "next/server";
import { feedLocale } from "@/lib/feed";
import { countryFromHeaders } from "@/lib/page-hit";
import { trustedClientIp } from "@/lib/client-ip";
import { createRateLimiter } from "@/lib/rate-limit";
import { MAX_RESUME_BYTES, MAX_TEXT_CHARS, WORLDWIDE } from "@/lib/cv/constants";
import { isCountry } from "@/lib/cv/countries";
import type { JobSection } from "@/lib/job-extras/similar";
import { jobMatchEnabled } from "@/lib/job-match/settings";
import { runMatch, type MatchResponse } from "@/lib/job-match/run";
import { loadCardJob, proPool } from "@/lib/job-match/server";
import { countMatchEvent } from "@/lib/job-match/events";

export const dynamic = "force-dynamic";

const SECTIONS: JobSection[] = ["ai", "tech", "world"];
// Personal answer: never kept by a shared cache.
const PRIVATE = { "cache-control": "private, no-store" };
// Per sender, in memory only (lib/rate-limit.ts); a global ceiling so a flood cannot take the server's CPU (PDF reading).
const limiter = createRateLimiter({ limit: 10, windowMs: 60_000, globalLimit: 240 });

const answer = (body: MatchResponse, status = 200) => NextResponse.json(body, { status, headers: PRIVATE });

/**
 * "Your match with this job" (switch job_match_card). The CV (pasted text or a PDF/Word file) is read in memory for this answer
 * only: it is not written to the database, a file or a log, and the response is not cached. The country is the one picked in
 * the card, else the host's geo header, for this answer only.
 */
export async function POST(req: Request) {
  if (!(await jobMatchEnabled())) return NextResponse.json({ ok: false, error: "unavailable" }, { status: 404, headers: PRIVATE });
  if (!limiter.check(trustedClientIp(req.headers)).ok) return answer({ ok: false, error: "busy" }, 429);

  let fd: FormData;
  try {
    fd = await req.formData();
  } catch {
    return answer({ ok: false, error: "short" }, 400);
  }
  const section = String(fd.get("section") ?? "") as JobSection;
  const slug = String(fd.get("slug") ?? "");
  if (!SECTIONS.includes(section) || !/^[a-z0-9-]{1,191}$/i.test(slug)) return answer({ ok: false, error: "unavailable" }, 400);
  const locale = feedLocale(String(fd.get("locale") ?? ""));
  const picked = String(fd.get("country") ?? "").toUpperCase();
  const geo = countryFromHeaders(req.headers);
  const country = picked === WORLDWIDE ? WORLDWIDE : isCountry(picked) ? picked : isCountry(geo) ? geo : WORLDWIDE;

  let text = String(fd.get("text") ?? "");
  const file = fd.get("file");
  if (file && typeof file === "object" && file.size > 0) {
    if (file.size > MAX_RESUME_BYTES) return answer({ ok: false, error: "file" });
    try {
      const [{ extractFile }, bytes] = await Promise.all([import("@/lib/cv/extract"), file.arrayBuffer()]);
      text = (await extractFile(new Uint8Array(bytes))).result.text;
    } catch {
      return answer({ ok: false, error: "file" });
    }
  } else {
    const { extractPasted } = await import("@/lib/cv/extract");
    text = extractPasted(text.slice(0, MAX_TEXT_CHARS * 2)).text;
  }

  const res = await runMatch({ text: text.slice(0, MAX_TEXT_CHARS), country, section, slug }, { loadJob: loadCardJob, pool: proPool });
  if (res.ok) await countMatchEvent("match_done", locale);
  return answer(res);
}

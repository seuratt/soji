import { NextResponse } from "next/server";
import { feedLocale } from "@/lib/feed";
import { countryFromHeaders } from "@/lib/page-hit";
import { trustedClientIp } from "@/lib/client-ip";
import { createRateLimiter } from "@/lib/rate-limit";
import { MAX_TEXT_CHARS, WORLDWIDE } from "@/lib/cv/constants";
import { isCountry } from "@/lib/cv/countries";
import type { JobSection } from "@/lib/job-extras/similar";
import { getTechSettings } from "@/lib/tech-jobs/settings";
import { jobMatchEnabled } from "@/lib/job-match/settings";
import { runMatch, type MatchResponse } from "@/lib/job-match/run";
import { loadCardJob, proPool } from "@/lib/job-match/server";
import { countMatchEvent } from "@/lib/job-match/events";
import { pickCvText, sameSite } from "@/lib/job-match/request";

export const dynamic = "force-dynamic";

const SECTIONS: JobSection[] = ["ai", "tech", "world"];
// Personal answer: never kept by a shared cache.
const PRIVATE = { "cache-control": "private, no-store" };
// Checks, counted only once a request is valid (lib/rate-limit.ts: per sender, in memory only, plus a global ceiling).
const checks = createRateLimiter({ limit: 10, windowMs: 60_000, globalLimit: 60 });
// Reading a PDF/Word file is the expensive part (CPU on a shared host): its own, lower ceiling.
const files = createRateLimiter({ limit: 4, windowMs: 60_000, globalLimit: 20 });

const answer = (body: MatchResponse, status = 200) => NextResponse.json(body, { status, headers: PRIVATE });
const notFound = () => NextResponse.json({ ok: false, error: "unavailable" }, { status: 404, headers: PRIVATE });

/**
 * "Your match with this job" (switch job_match_card). The CV (pasted text or a PDF/Word file) is read in memory for this answer
 * only: it is not written to the database, a file or a log, and the response is not cached. The country is the one picked in
 * the card, else the host's geo header, for this answer only.
 * Production note: the per-visitor limit keys on trustedClientIp, which reads the first X-Forwarded-For value unless
 * CLIENT_IP_HEADER or TRUSTED_PROXY_HOPS is set (lib/client-ip.ts); the global ceilings hold either way.
 */
export async function POST(req: Request) {
  if (!(await jobMatchEnabled())) return notFound();
  if (!sameSite(req.headers)) return answer({ ok: false, error: "unavailable" }, 403);

  let fd: FormData;
  try {
    fd = await req.formData();
  } catch {
    return answer({ ok: false, error: "short" }, 400);
  }
  const section = String(fd.get("section") ?? "") as JobSection;
  const slug = String(fd.get("slug") ?? "");
  if (!SECTIONS.includes(section) || !/^[a-z0-9-]{1,191}$/i.test(slug)) return answer({ ok: false, error: "unavailable" }, 400);
  // Tech & Startups switched off: its roles do not exist for the public, here either.
  if (section === "tech" && !(await getTechSettings()).publicOn) return notFound();

  const sender = trustedClientIp(req.headers);
  if (!checks.check(sender).ok) return answer({ ok: false, error: "busy" }, 429);
  const locale = feedLocale(String(fd.get("locale") ?? ""));
  const picked = String(fd.get("country") ?? "").toUpperCase();
  const geo = countryFromHeaders(req.headers);
  const country = picked === WORLDWIDE ? WORLDWIDE : isCountry(picked) ? picked : isCountry(geo) ? geo : WORLDWIDE;

  const raw = fd.get("file");
  const file = raw && typeof raw === "object" && raw.size > 0 ? raw : null;
  if (file && !files.check(sender).ok) return answer({ ok: false, error: "busy" }, 429);
  const { extractFile, extractPasted } = await import("@/lib/cv/extract");
  const cv = await pickCvText(
    String(fd.get("text") ?? "").slice(0, MAX_TEXT_CHARS * 2),
    file ? { size: file.size, read: async () => new Uint8Array(await file.arrayBuffer()) } : null,
    async (bytes) => (await extractFile(bytes)).result,
    extractPasted,
  );
  if ("error" in cv) return answer({ ok: false, error: cv.error });

  const res = await runMatch({ text: cv.text.slice(0, MAX_TEXT_CHARS), country, section, slug }, { loadJob: loadCardJob, pool: proPool });
  if (res.ok) await countMatchEvent("match_done", locale);
  return answer(res);
}

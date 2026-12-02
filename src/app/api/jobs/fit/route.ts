import { NextResponse } from "next/server";
import { feedLocale } from "@/lib/feed";
import { countryFromHeaders } from "@/lib/page-hit";
import { jobFit } from "@/lib/job-extras/fit-data";
import type { JobSection } from "@/lib/job-extras/similar";

export const dynamic = "force-dynamic";

const SECTIONS: JobSection[] = ["ai", "tech", "world"];
const NONE = { country: null, verdict: null, similar: [] };
// Personal to the visitor (their country): never stored by a shared cache.
const PRIVATE = { "cache-control": "private, no-store" };

/**
 * The personalised half of a job page's "Can I apply?" block (SEO-11). The job pages stay cached for everyone; the browser
 * asks this route afterwards. The country is read from the host/CDN header for this answer only: it is not written to the
 * database, a cookie or a log.
 */
export async function GET(req: Request) {
  const url = new URL(req.url);
  const section = url.searchParams.get("k") as JobSection;
  const slug = url.searchParams.get("s") ?? "";
  if (!SECTIONS.includes(section) || !/^[a-z0-9-]{1,191}$/i.test(slug)) return NextResponse.json(NONE, { status: 400, headers: PRIVATE });
  const country = countryFromHeaders(req.headers);
  if (country === "XX") return NextResponse.json(NONE, { headers: PRIVATE });
  const fit = await jobFit(section, slug, feedLocale(url.searchParams.get("l")), country).catch(() => null);
  if (!fit) return NextResponse.json(NONE, { headers: PRIVATE });
  return NextResponse.json({ country, ...fit }, { headers: PRIVATE });
}

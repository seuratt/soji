import { NextResponse } from "next/server";
import { trustedClientIp } from "@/lib/client-ip";
import { partnerJobs } from "@/lib/partner-jobs/jobs";
import { worldEnabled } from "@/lib/world/db";

export const dynamic = "force-dynamic";

const LOCALES = ["en", "pt", "es", "fr", "de", "it", "hi"];

/**
 * Partner roles for the Worldwide search block (src/lib/partner-jobs/jobs.ts). Asked by the page in the visitor's browser when the
 * block scrolls into view, so crawlers rarely spend the partners' daily allowance and the page itself stays fast. Only searches
 * (a query, a place or a country) get an answer.
 */
export async function GET(req: Request) {
  const sp = new URL(req.url).searchParams;
  const q = (sp.get("q") ?? "").slice(0, 80).trim();
  const loc = (sp.get("loc") ?? "").slice(0, 60).trim();
  const country = /^[A-Z]{2}$/.test(sp.get("country") ?? "") ? sp.get("country")! : "";
  const locale = LOCALES.includes(sp.get("locale") ?? "") ? sp.get("locale")! : "en";
  const headers = { "cache-control": "private, max-age=600" };
  if (!worldEnabled() || (!q && !loc && !country)) return NextResponse.json({ via: null, jobs: [] }, { headers });
  const result = await partnerJobs({ q, loc, country, locale }, { ip: trustedClientIp(req.headers), userAgent: req.headers.get("user-agent") ?? "" });
  return NextResponse.json(result, { headers });
}

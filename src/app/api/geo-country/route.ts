import { NextResponse } from "next/server";
import { countryFromHeaders } from "@/lib/page-hit";

export const dynamic = "force-dynamic";

/**
 * The visitor's country for pre-selecting a country picker (SEO-28 "Can I apply from…?"). Read from the host/CDN geo header
 * for this answer only: not stored in the database, a cookie or a log, and never cached by a shared cache. The page that asks
 * stays the same (and cached) for everyone.
 */
export function GET(req: Request) {
  const country = countryFromHeaders(req.headers);
  return NextResponse.json({ country: country === "XX" ? null : country }, { headers: { "cache-control": "private, no-store" } });
}

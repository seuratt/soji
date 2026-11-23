import { NextResponse } from "next/server";
import { verifyCvReview } from "@/lib/cv/process";
import { localizedPath } from "@/lib/seo";
import { absoluteUrl } from "@/lib/site";

export const dynamic = "force-dynamic";

/** The link in the confirmation email. Confirms the address, then sends the visitor to their private result page. */
export async function GET(_req: Request, { params }: { params: Promise<{ locale: string; token: string }> }) {
  const { locale, token } = await params;
  const resultToken = await verifyCvReview(token).catch((e) => {
    console.error("cv-review: verify failed", e instanceof Error ? e.message : e);
    return null;
  });
  const target = resultToken ? localizedPath(locale, `cv-review/r/${resultToken}`) : localizedPath(locale, "cv-review/r/invalid");
  const res = NextResponse.redirect(absoluteUrl(target), 303) // never req.url: behind the proxy it is the internal 0.0.0.0 host;
  res.headers.set("Cache-Control", "private, no-store");
  res.headers.set("X-Robots-Tag", "noindex, nofollow");
  return res;
}

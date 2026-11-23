import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { absoluteUrl } from "@/lib/site";
import { attributeUnsubscribe } from "@/lib/newsletter-campaigns";

export const dynamic = "force-dynamic";

/** RFC 8058 one-click unsubscribe (mail clients POST here; the token is in the query string). */
export async function POST(req: Request) {
  const params = new URL(req.url).searchParams;
  const token = params.get("t") ?? "";
  if (token) {
    await prisma.newsletterSubscriber
      .updateMany({ where: { token, unsubscribedAt: null }, data: { unsubscribedAt: new Date() } })
      .catch(() => undefined);
    await attributeUnsubscribe(token, params.get("c")).catch(() => undefined);
  }
  return new NextResponse(null, { status: 200 });
}

/** A plain visit (e.g. link preview) never unsubscribes: send people to the confirmation page. */
export async function GET(req: Request) {
  const params = new URL(req.url).searchParams;
  const token = params.get("t") ?? "";
  const c = params.get("c");
  return NextResponse.redirect(absoluteUrl(token ? `/unsubscribe/${token}${c ? `?c=${encodeURIComponent(c)}` : ""}` : "/"), 302);
}

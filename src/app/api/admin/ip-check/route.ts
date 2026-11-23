import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { trustedClientIp } from "@/lib/client-ip";

export const dynamic = "force-dynamic";

/**
 * Admin-only diagnostic (audit S4): shows the proxy headers of YOUR OWN request so the owner can confirm which value is the real
 * client IP behind Hostinger and set TRUSTED_PROXY_HOPS / CLIENT_IP_HEADER. 404 for anyone else. Nothing is stored.
 */
export async function GET(req: Request) {
  if (!(await auth())) return new NextResponse(null, { status: 404 });
  const pick = ["x-forwarded-for", "x-real-ip", "x-forwarded-proto", "cf-connecting-ip", "true-client-ip", "x-client-ip", "forwarded"];
  const seen = Object.fromEntries(pick.map((k) => [k, req.headers.get(k)]).filter(([, v]) => v));
  return NextResponse.json({ resolvedClientIp: trustedClientIp(req.headers), headers: seen, hint: "Compare with your public IP (e.g. ifconfig.me). The right one should equal resolvedClientIp." }, { headers: { "cache-control": "no-store" } });
}

import { randomBytes } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { currentAccess } from "@/lib/app/entitlements-server";
import { getTechSettings } from "@/lib/tech-jobs/settings";
import { registerApply, type Applicant } from "@/lib/tech-jobs/apply";
import { techPath } from "@/lib/tech-jobs/paths";
import { absoluteUrl } from "@/lib/site";

export const dynamic = "force-dynamic";

const ANON_COOKIE = "sj_anon";

/**
 * "Apply on the company's site" for a Tech & Startups role (spec §6/§15): counts the click and sends the person to the
 * employer's own posting. With the counter on and the weekly number reached, the role page shows one screen first; its
 * "continue to the posting" link comes back here with ?continue=1 and still opens the posting (never a block).
 */
export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const locale = req.nextUrl.searchParams.get("l") ?? "en";
  const job = await prisma.techJob.findUnique({ where: { id }, select: { id: true, slug: true, url: true, applyUrl: true, closedAt: true } });
  const settings = await getTechSettings();
  if (!job || job.closedAt || !settings.publicOn) return new NextResponse(null, { status: 404 });

  const { account, ent } = await currentAccess().catch(() => ({ account: null, ent: null }));
  // The browser id exists only while the counter is on (it is the only thing it is for; privacy policy, spec §15).
  const existing = req.cookies.get(ANON_COOKIE)?.value;
  const anonKey = settings.limitOn && !account ? (existing && /^[a-f0-9]{32}$/.test(existing) ? existing : randomBytes(16).toString("hex")) : null;
  const who: Applicant = account ? (ent?.paid ? { kind: "pro" } : { kind: "free", accountId: account.id }) : { kind: "anon", anonKey };
  const state = await registerApply(job.id, who, {
    limitOn: settings.limitOn, confirmed: req.nextUrl.searchParams.get("continue") === "1", accountId: account?.id ?? null,
  });

  const target = state.showLimit
    ? absoluteUrl(`${techPath(locale, job.slug)}?limit=${who.kind}`)
    : job.applyUrl || job.url;
  const res = NextResponse.redirect(target, 302);
  res.headers.set("Cache-Control", "no-store");
  res.headers.set("X-Robots-Tag", "noindex");
  if (anonKey && anonKey !== existing) {
    res.cookies.set(ANON_COOKIE, anonKey, { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/", maxAge: 30 * 86_400 });
  }
  return res;
}

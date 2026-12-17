import { NextResponse } from "next/server";
import { routing } from "@/i18n/routing";
import { clientKey, createRateLimiter } from "@/lib/rate-limit";
import { parseLead } from "@/lib/data-partners/programs";
import { purgeStaleLeads, saveLead } from "@/lib/data-partners/store";
import { sendLeadMails } from "@/lib/data-partners/mail";
import { dpTurnstileOk } from "@/lib/data-partners/turnstile";
import { SITE_URL } from "@/lib/site";

/**
 * POST /api/data-partners/lead: the /data-partners form (brief §11–12). Anti-spam: same-origin only, honeypot ("website"),
 * 5 per IP per hour (memory only, the IP is never stored), free mailboxes refused, Turnstile once its keys exist.
 */
export const dynamic = "force-dynamic";

const perIp = createRateLimiter({ limit: 5, windowMs: 60 * 60 * 1000, globalLimit: 300 });

function sameOrigin(req: Request) {
  const origin = req.headers.get("origin");
  if (!origin) return false;
  try {
    const host = new URL(origin).host;
    return host === (req.headers.get("x-forwarded-host") ?? req.headers.get("host"));
  } catch {
    return false;
  }
}

export async function POST(req: Request) {
  if (!sameOrigin(req)) return NextResponse.json({ ok: false, error: "origin" }, { status: 403 });
  let body: Record<string, unknown>;
  try {
    const raw = await req.text();
    if (raw.length > 8000) return NextResponse.json({ ok: false, error: "size" }, { status: 413 });
    body = JSON.parse(raw);
  } catch {
    return NextResponse.json({ ok: false, error: "json" }, { status: 400 });
  }
  // Honeypot: a bot that fills the hidden field gets a success and nothing is saved or sent.
  if (typeof body.website === "string" && body.website.trim()) return NextResponse.json({ ok: true });
  const ip = clientKey(req.headers);
  const limit = perIp.check(ip);
  if (!limit.ok) return NextResponse.json({ ok: false, error: "rate" }, { status: 429, headers: { "retry-after": String(limit.retryAfterSec) } });
  if (!(await dpTurnstileOk(body.turnstile, ip === "unknown" ? null : ip))) return NextResponse.json({ ok: false, error: "captcha" }, { status: 400 });

  const parsed = parseLead(body, routing.locales);
  if (!parsed.ok) return NextResponse.json({ ok: false, errors: parsed.errors }, { status: 422 });
  try {
    const row = await saveLead(parsed.lead);
    const origin = process.env.NODE_ENV === "production" ? SITE_URL : new URL(req.url).origin;
    await sendLeadMails(parsed.lead, row.id, origin);
    void purgeStaleLeads().catch(() => {});
    return NextResponse.json({ ok: true });
  } catch (e) {
    console.error("[data-partners] lead failed", e instanceof Error ? e.message : e);
    return NextResponse.json({ ok: false, error: "server" }, { status: 500 });
  }
}

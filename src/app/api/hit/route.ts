import { NextResponse } from "next/server";
import { randomUUID } from "node:crypto";
import { prisma } from "@/lib/prisma";
import { campaignEventPath, classifySource, countryFromHeaders, isBot, normalizePath } from "@/lib/page-hit";
import { trustedClientIp } from "@/lib/client-ip";

export const dynamic = "force-dynamic";

// Light abuse guard kept in memory only (never written anywhere): at most 90 counted hits per minute per sender.
const WINDOW_MS = 60_000;
const MAX_PER_WINDOW = 90;
const buckets = new Map<string, { n: number; reset: number }>();

function allowed(key: string, now: number) {
  const b = buckets.get(key);
  if (!b || b.reset < now) {
    if (buckets.size > 5000) buckets.clear();
    buckets.set(key, { n: 1, reset: now + WINDOW_MS });
    return true;
  }
  return ++b.n <= MAX_PER_WINDOW;
}

/** Counts one page view. Always answers 204 (the visitor never sees an error and nothing is revealed). */
export async function POST(req: Request) {
  const done = new NextResponse(null, { status: 204 });
  try {
    if (isBot(req.headers.get("user-agent"))) return done;
    const text = await req.text();
    if (text.length > 1000) return done;
    const body = JSON.parse(text) as { path?: string; ref?: string; utm?: string; src?: string; cmp?: string; cnt?: string };
    const norm = normalizePath(String(body.path ?? ""));
    if (!norm) return done;

    const ownHost = new URL(process.env.NEXTAUTH_URL ?? "https://hiring.sojistudio.com").host;
    const ref = String(body.ref ?? "").slice(0, 200);
    let refHost: string | null = null;
    try {
      refHost = ref ? new URL(ref).host : null;
    } catch {
      refHost = null;
    }
    const utmSource = String(body.src ?? "").slice(0, 40);
    const source = classifySource(refHost, String(body.utm ?? "").slice(0, 30), ownHost, utmSource);
    const country = countryFromHeaders(req.headers);

    // The sender key lives in memory for the length of the window only; it is not stored.
    const sender = trustedClientIp(req.headers);
    if (!allowed(sender, Date.now())) return done;

    const day = new Date().toISOString().slice(0, 10);
    const count = (path: string) =>
      prisma.$executeRawUnsafe(
        "INSERT INTO `PageHit` (`id`, `day`, `path`, `locale`, `source`, `country`, `count`) VALUES (?, ?, ?, ?, ?, ?, 1) ON DUPLICATE KEY UPDATE `count` = `count` + 1",
        randomUUID(),
        day,
        path,
        norm.locale,
        source,
        country,
      );
    await count(norm.path);
    // Landing on a tagged link (newsletter, share): one more row per campaign and content, so each link can be measured.
    const event = body.cmp ? campaignEventPath({ source: utmSource, campaign: String(body.cmp).slice(0, 80), content: String(body.cnt ?? "").slice(0, 80) }) : null;
    if (event) await count(event);
  } catch {
    /* counting must never break a page */
  }
  return done;
}

import { NextResponse } from "next/server";
import { randomUUID } from "node:crypto";
import { prisma } from "@/lib/prisma";
import { feedLocale } from "@/lib/feed";
import { trustedClientIp } from "@/lib/client-ip";

export const dynamic = "force-dynamic";

const ANSWERS = ["yes", "not_yet", "not_for_me"];
const buckets = new Map<string, { n: number; reset: number }>();

function allowed(key: string) {
  const now = Date.now();
  const b = buckets.get(key);
  if (!b || b.reset < now) {
    if (buckets.size > 5000) buckets.clear();
    buckets.set(key, { n: 1, reset: now + 3_600_000 });
    return true;
  }
  return ++b.n <= 30; // 30 answers per hour per sender, kept in memory only
}

/** Counts one answer to "Did you apply?". Stores only the role, the answer, the language and the day. */
export async function POST(req: Request) {
  try {
    const sender = trustedClientIp(req.headers);
    if (!allowed(sender)) return new NextResponse(null, { status: 204 });
    const body = (await req.json()) as { slug?: unknown; answer?: unknown; locale?: unknown };
    const slug = typeof body.slug === "string" && /^[a-z0-9-]{1,191}$/.test(body.slug) ? body.slug : null;
    const answer = typeof body.answer === "string" && ANSWERS.includes(body.answer) ? body.answer : null;
    if (!slug || !answer) return new NextResponse(null, { status: 400 });
    const exists = await prisma.job.findUnique({ where: { slug }, select: { id: true } });
    if (!exists) return new NextResponse(null, { status: 204 });
    await prisma.$executeRawUnsafe(
      "INSERT INTO `ApplyFeedback` (`id`, `jobSlug`, `answer`, `locale`, `day`, `count`) VALUES (?, ?, ?, ?, ?, 1) ON DUPLICATE KEY UPDATE `count` = `count` + 1",
      randomUUID(),
      slug,
      answer,
      feedLocale(typeof body.locale === "string" ? body.locale : null),
      new Date().toISOString().slice(0, 10),
    );
  } catch {
    /* never surface an error to the visitor */
  }
  return new NextResponse(null, { status: 204 });
}

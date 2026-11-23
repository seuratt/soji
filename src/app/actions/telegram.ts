"use server";

import { prisma } from "@/lib/prisma";
import { senderIp } from "@/lib/academy/session";
import { createRateLimiter } from "@/lib/rate-limit";
import { telegramEnabled, telegramStartLink, telegramUnlink } from "@/lib/telegram";

const limit = createRateLimiter({ limit: 20, windowMs: 3_600_000, globalLimit: 2000 });

async function subscriberFor(token: string) {
  if (!/^[A-Za-z0-9_-]{16,128}$/.test(token)) return null;
  const sub = await prisma.newsletterSubscriber.findUnique({ where: { token } });
  return sub && !sub.unsubscribedAt ? sub : null;
}

/** Deep link to the SOJI bot for the subscriber who owns this alerts token (spec 2026-11-18 §2). */
export async function telegramConnect(token: string): Promise<{ ok: true; url: string } | { ok: false }> {
  if (!telegramEnabled() || !limit.check(await senderIp()).ok) return { ok: false };
  const sub = await subscriberFor(token);
  if (!sub) return { ok: false };
  const url = await telegramStartLink(sub.id);
  return url ? { ok: true, url } : { ok: false };
}

export async function telegramDisconnect(token: string): Promise<boolean> {
  if (!limit.check(await senderIp()).ok) return false;
  const sub = await subscriberFor(token);
  if (!sub) return false;
  await telegramUnlink(sub.id);
  return true;
}

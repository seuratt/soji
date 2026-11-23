import { timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { handleTelegramUpdate, telegramEnabled } from "@/lib/telegram";

export const dynamic = "force-dynamic";

const same = (a: string, b: string) => a.length === b.length && timingSafeEqual(Buffer.from(a), Buffer.from(b));

/** Telegram bot webhook (spec 2026-11-18 §2). Telegram sends the secret set in setWebhook; anything else is a 404. */
export async function POST(req: Request) {
  const secret = process.env.TELEGRAM_WEBHOOK_SECRET;
  const got = req.headers.get("x-telegram-bot-api-secret-token") ?? "";
  if (!telegramEnabled() || !secret || !same(got, secret)) return new NextResponse(null, { status: 404 });
  const update = await req.json().catch(() => null);
  if (update) await handleTelegramUpdate(update).catch((e) => console.error("telegram update failed", e instanceof Error ? e.message : e));
  // Always 200 so Telegram does not retry the same update.
  return NextResponse.json({ ok: true });
}

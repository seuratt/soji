import { NextResponse } from "next/server";
import { cronSecretOk } from "@/lib/cron-auth";
import { telegramApi, telegramEnabled } from "@/lib/telegram";
import { SITE_URL } from "@/lib/site";

export const dynamic = "force-dynamic";

/**
 * One-off setup after the bot token is in the environment: registers the webhook with its secret and the bot commands.
 * Called by the owner with the cron secret header (POST /api/telegram/setup, x-cron-secret).
 */
export async function POST(req: Request) {
  if (!cronSecretOk(req.headers.get("x-cron-secret"), process.env.CRON_SECRET)) return new NextResponse(null, { status: 404 });
  if (!telegramEnabled() || !process.env.TELEGRAM_WEBHOOK_SECRET) return NextResponse.json({ ok: false, error: "TELEGRAM_BOT_TOKEN, TELEGRAM_BOT_USERNAME and TELEGRAM_WEBHOOK_SECRET are needed" }, { status: 400 });
  const hook = await telegramApi("setWebhook", { url: `${SITE_URL}/api/telegram/webhook`, secret_token: process.env.TELEGRAM_WEBHOOK_SECRET, allowed_updates: ["message"], drop_pending_updates: true });
  const cmds = await telegramApi("setMyCommands", { commands: [{ command: "stop", description: "Turn off job alerts" }] });
  return NextResponse.json({ ok: hook.ok && cmds.ok, webhook: hook, commands: cmds });
}

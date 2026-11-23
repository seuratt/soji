import { randomBytes } from "node:crypto";
import { prisma } from "@/lib/prisma";
import { digestJobs, manageUrl } from "@/lib/newsletter";
import { prefsFromRow } from "@/lib/alerts";
import { absoluteUrl } from "@/lib/site";
import { localizedPath } from "@/lib/seo";
import { TELEGRAM_COPY, telegramLocale } from "@/lib/telegram-copy";

/**
 * Telegram job alerts (spec docs/ESPECIFICACAO_FEATURES_LANCAMENTO_2026-11-18.md §2). A newsletter subscriber links a chat
 * through t.me/<bot>?start=<code>; once a day the bot sends the new jobs that match the same filters as the e-mail alerts.
 * Off until TELEGRAM_BOT_TOKEN and TELEGRAM_BOT_USERNAME are set (and TELEGRAM_WEBHOOK_SECRET for the webhook).
 */
export const telegramEnabled = () => !!process.env.TELEGRAM_BOT_TOKEN && !!process.env.TELEGRAM_BOT_USERNAME;

const CODE_TTL_MS = 48 * 3_600_000;
/** Send hour (Lisbon) for the daily message; the 10-minute cron sends to anyone not sent today after this hour. */
export const SEND_HOUR = 9;
const MAX_JOBS = 8;
const BATCH = 25;

export async function telegramApi(method: string, body: Record<string, unknown>): Promise<{ ok: boolean; description?: string; error_code?: number }> {
  const token = process.env.TELEGRAM_BOT_TOKEN;
  if (!token) return { ok: false, description: "no token" };
  const r = await fetch(`https://api.telegram.org/bot${token}/${method}`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
  return (await r.json().catch(() => ({ ok: false, description: `http ${r.status}` }))) as { ok: boolean; description?: string; error_code?: number };
}

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

/** One-time link code for a subscriber (re-used while fresh). Returns the t.me deep link. */
export async function telegramStartLink(subscriberId: string, now = new Date()): Promise<string | null> {
  if (!telegramEnabled()) return null;
  const row = await prisma.telegramLink.findUnique({ where: { subscriberId } });
  let code = row?.code && row.codeAt && now.getTime() - row.codeAt.getTime() < CODE_TTL_MS ? row.code : null;
  if (!code) {
    code = randomBytes(12).toString("base64url").slice(0, 16);
    await prisma.telegramLink.upsert({ where: { subscriberId }, update: { code, codeAt: now }, create: { subscriberId, code, codeAt: now } });
  }
  return `https://t.me/${process.env.TELEGRAM_BOT_USERNAME}?start=${code}`;
}

export async function telegramUnlink(subscriberId: string) {
  const row = await prisma.telegramLink.findUnique({ where: { subscriberId } });
  if (!row) return;
  if (row.chatId) await telegramApi("sendMessage", { chat_id: row.chatId, text: TELEGRAM_COPY.en.stopped }).catch(() => {});
  await prisma.telegramLink.update({ where: { subscriberId }, data: { chatId: null, linkedAt: null, code: null, codeAt: null } });
}

type Update = { message?: { chat?: { id?: number | string; type?: string }; text?: string } };

/** Webhook handler: /start <code> links, /stop unlinks, anything else gets the help text. Private chats only. */
export async function handleTelegramUpdate(u: Update, now = new Date()): Promise<void> {
  const chat = u.message?.chat;
  const text = (u.message?.text ?? "").trim();
  if (!chat?.id || chat.type !== "private") return;
  const chatId = String(chat.id);
  const linked = await prisma.telegramLink.findUnique({ where: { chatId } });
  const sub = linked ? await prisma.newsletterSubscriber.findUnique({ where: { id: linked.subscriberId } }) : null;
  const c = TELEGRAM_COPY[telegramLocale(sub?.locale)];
  const reply = (t: string) => telegramApi("sendMessage", { chat_id: chatId, text: t, parse_mode: "HTML", disable_web_page_preview: true });

  const start = text.match(/^\/start(?:@\w+)?\s+([A-Za-z0-9_-]{8,24})$/);
  if (start) {
    const row = await prisma.telegramLink.findUnique({ where: { code: start[1] } });
    if (!row || !row.codeAt || now.getTime() - row.codeAt.getTime() > CODE_TTL_MS) return void (await reply(TELEGRAM_COPY[telegramLocale(sub?.locale)].badCode));
    const owner = await prisma.newsletterSubscriber.findUnique({ where: { id: row.subscriberId } });
    if (!owner || owner.unsubscribedAt) return void (await reply(TELEGRAM_COPY.en.badCode));
    // One chat ↔ one subscriber: a chat linked elsewhere moves here.
    await prisma.telegramLink.updateMany({ where: { chatId, NOT: { id: row.id } }, data: { chatId: null, linkedAt: null } });
    await prisma.telegramLink.update({ where: { id: row.id }, data: { chatId, linkedAt: now, code: null, codeAt: null } });
    const oc = TELEGRAM_COPY[telegramLocale(owner.locale)];
    return void (await reply(`${oc.linked}\n\n${oc.manage.replace("{url}", owner.token ? manageUrl(owner.locale, owner.token) : absoluteUrl(localizedPath(owner.locale, "jobs")))}`));
  }
  if (/^\/stop\b/.test(text)) {
    if (linked) await prisma.telegramLink.update({ where: { id: linked.id }, data: { chatId: null, linkedAt: null } });
    return void (await reply(c.stopped));
  }
  await reply(linked ? c.help : c.notLinked);
}

const lisbon = (now: Date) => {
  const p = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Lisbon", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", hourCycle: "h23" }).formatToParts(now);
  const g = (t: string) => p.find((x) => x.type === t)!.value;
  return { day: `${g("year")}-${g("month")}-${g("day")}`, hour: Number(g("hour")) };
};

export type TelegramRun = { enabled: boolean; sent: number; empty: number; failed: number };

/** Daily send: each linked chat gets the jobs added since its last message (or the last 24 h), with its subscriber's filters. */
export async function runTelegramAlerts(now = new Date()): Promise<TelegramRun> {
  const out: TelegramRun = { enabled: telegramEnabled(), sent: 0, empty: 0, failed: 0 };
  if (!out.enabled) return out;
  const { day, hour } = lisbon(now);
  if (hour < SEND_HOUR) return out;
  const links = await prisma.telegramLink.findMany({ where: { chatId: { not: null } }, take: 500 });
  const due = links.filter((l) => !l.lastSentAt || lisbon(l.lastSentAt).day !== day).slice(0, BATCH);
  for (const l of due) {
    const sub = await prisma.newsletterSubscriber.findUnique({ where: { id: l.subscriberId } });
    if (!sub || sub.unsubscribedAt) {
      await prisma.telegramLink.update({ where: { id: l.id }, data: { chatId: null, linkedAt: null } });
      continue;
    }
    const since = l.lastSentAt ?? new Date(now.getTime() - 86_400_000);
    // digestJobs = last 7 days with the subscriber's filters; keep only what is newer than the last message.
    const jobs = (await digestJobs(sub.locale, now, prefsFromRow(sub))).filter((j) => !j.addedAt || j.addedAt > since);
    await prisma.telegramLink.update({ where: { id: l.id }, data: { lastSentAt: now } });
    if (!jobs.length) {
      out.empty++;
      continue;
    }
    const c = TELEGRAM_COPY[telegramLocale(sub.locale)];
    const lines = jobs.slice(0, MAX_JOBS).map((j) => {
      const url = absoluteUrl(localizedPath(sub.locale, `jobs/${j.slug}`)) + "?utm_source=telegram&utm_medium=alert";
      return `• <a href="${url}">${esc(j.title)}</a> · ${esc(j.company)}${j.pay ? ` · ${esc(j.pay)}` : ""}`;
    });
    const text = `<b>${esc(c.header.replace("{n}", String(Math.min(jobs.length, MAX_JOBS))))}</b>\n\n${lines.join("\n")}\n\n${c.manage.replace("{url}", sub.token ? manageUrl(sub.locale, sub.token) : absoluteUrl("/"))}\n${c.stopHint}`;
    const r = await telegramApi("sendMessage", { chat_id: l.chatId, text, parse_mode: "HTML", disable_web_page_preview: true });
    if (r.ok) out.sent++;
    else {
      out.failed++;
      // 403 = the person blocked the bot: stop sending.
      if (r.error_code === 403) await prisma.telegramLink.update({ where: { id: l.id }, data: { chatId: null, linkedAt: null } });
    }
  }
  return out;
}

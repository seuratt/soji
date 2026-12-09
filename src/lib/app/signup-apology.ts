import { prisma } from "@/lib/prisma";
import { sendTransactional, type MailMessage, type MailResult } from "@/lib/mail/transactional";
import { SIGNUP_APOLOGY } from "./signup-apology-content";

/**
 * One-off send of the "your sign-up failed, it works now" e-mail (Pedro 2026-12-09: "Pela App via Brevo").
 * The recipients are written by hand into AppSetting `signup_apology_mail` as {"pending":[{"to":"…","locale":"en"}]}.
 * The app-support cron (every 5 min) drains it: each row is moved to `sent` before its e-mail goes out, so a second run
 * or a crash never sends twice; a failed send moves to `failed` and is not retried. No key or an empty list: nothing happens.
 */
export const SIGNUP_APOLOGY_KEY = "signup_apology_mail";

type Row = { to: string; locale: string };
type State = { pending: Row[]; sent: string[]; failed: { to: string; error: string }[] };

function parse(raw: string | undefined | null): State | null {
  if (!raw) return null;
  try {
    const v = JSON.parse(raw) as Partial<State>;
    return { pending: Array.isArray(v.pending) ? v.pending : [], sent: v.sent ?? [], failed: v.failed ?? [] };
  } catch {
    return null;
  }
}

const mask = (to: string) => to.replace(/^(.{0,3}).*@/, "$1***@");

export async function drainSignupApology(max = 20, send: (m: MailMessage) => Promise<MailResult> = sendTransactional) {
  const row = await prisma.appSetting.findUnique({ where: { key: SIGNUP_APOLOGY_KEY } }).catch(() => null);
  const state = parse(row?.value);
  if (!state || !state.pending.length) return { apologySent: 0, apologyFailed: 0 };
  const done = new Set([...state.sent, ...state.failed.map((f) => f.to)].map((x) => x.toLowerCase()));
  const next = state.pending.filter((r) => r && typeof r.to === "string" && /@/.test(r.to) && !done.has(r.to.toLowerCase())).slice(0, max);
  // Claim first: everything taken now leaves `pending` and is recorded as sent before any e-mail goes out.
  const claimed = new Set(next.map((r) => r.to.toLowerCase()));
  state.pending = state.pending.filter((r) => !claimed.has(String(r?.to).toLowerCase()) && !done.has(String(r?.to).toLowerCase()));
  state.sent.push(...next.map((r) => r.to));
  await prisma.appSetting.update({ where: { key: SIGNUP_APOLOGY_KEY }, data: { value: JSON.stringify(state) } });
  let sent = 0;
  for (const r of next) {
    const locale = r.locale === "pt" || r.locale === "es" ? r.locale : "en";
    const c = SIGNUP_APOLOGY[locale];
    const res = await send({ to: r.to, subject: c.subject, html: c.html, text: c.text, tag: "signup_apology", locale });
    if (res.ok) sent++;
    else {
      state.sent = state.sent.filter((x) => x.toLowerCase() !== r.to.toLowerCase());
      state.failed.push({ to: r.to, error: (res.error ?? "failed").slice(0, 120) });
      console.error("[signup apology] failed", mask(r.to), res.error);
    }
  }
  if (sent < next.length) await prisma.appSetting.update({ where: { key: SIGNUP_APOLOGY_KEY }, data: { value: JSON.stringify(state) } });
  return { apologySent: sent, apologyFailed: next.length - sent };
}

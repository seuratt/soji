import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { prisma } from "@/lib/prisma";

/**
 * Transactional e-mail for the SOJI App (spec D27, ticket APP-050). Never goes through the shared Hostinger SMTP pool.
 *
 * Provider, chosen by environment (decision APP-002 still open):
 *   TRANSACTIONAL_PROVIDER=brevo  + BREVO_API_KEY
 *   TRANSACTIONAL_PROVIDER=resend + RESEND_API_KEY
 *   anything else → "dev": the message is written to .mail-outbox/ (outside production) so flows can be tested end to end.
 * Sender: APP_MAIL_FROM (e.g. "SOJI <hello@sojistudio.com>"; falls back to ACADEMY_MAIL_FROM).
 * Every attempt is recorded in EmailLog (kind "app_<tag>"). A failure never throws to the caller: it returns { ok: false }.
 */
export type MailMessage = { to: string; subject: string; html: string; text: string; tag: string; locale?: string; metadataOnly?: boolean };
export type MailResult = { ok: boolean; provider: string; id?: string; error?: string; uncertain?: boolean };

type Provider = "brevo" | "resend" | "smtp" | "dev" | "none";

/**
 * Owner decision 2026-12-09 (replaces 2026-11-12): app e-mail goes through Brevo whenever BREVO_API_KEY is set, so it
 * never spends the Hostinger mailboxes' quota. Those mailboxes also send the Supabase Auth sign-up e-mails (info@), and
 * running them dry blocked sign-ups. TRANSACTIONAL_PROVIDER=smtp brings back the SMTP rotation; resend stays available.
 */
export function providerFromEnv(env: NodeJS.ProcessEnv = process.env): Provider {
  const p = (env.TRANSACTIONAL_PROVIDER ?? "").toLowerCase();
  if (p === "brevo" && env.BREVO_API_KEY) return "brevo";
  if (p === "resend" && env.RESEND_API_KEY) return "resend";
  if (p !== "smtp" && p !== "brevo" && env.BREVO_API_KEY && env.NODE_ENV === "production") return "brevo";
  if (env.MAIL_TRANSPORT === "json") return "smtp";
  if (env.SMTP_HOST && env.SMTP_USER && (p === "smtp" || env.NODE_ENV === "production")) return "smtp";
  return env.NODE_ENV === "production" ? "none" : "dev";
}

/** Daily ceiling per mailbox for everything that goes through SMTP (applications, follow-ups, app e-mail). */
export const SMTP_DAILY_PER_MAILBOX = Number(process.env.SMTP_DAILY_PER_MAILBOX ?? 95);
/** E-mail kinds sent through Brevo (newsletter, lifecycle): they do not use the SMTP mailboxes' quota. */
const BREVO_KINDS = ["NEWSLETTER", "WELCOME", "DAY3"];

function parseFrom(raw: string | undefined): { name: string; email: string } | null {
  if (!raw) return null;
  const m = raw.match(/^\s*(.*?)\s*<([^>]+)>\s*$/);
  if (m) return { name: m[1] || "SOJI", email: m[2]! };
  return /@/.test(raw) ? { name: "SOJI", email: raw.trim() } : null;
}

async function deliver(provider: Provider, msg: MailMessage, env: NodeJS.ProcessEnv): Promise<MailResult> {
  // Brevo default sender: the one the newsletter already sends from (verified in Brevo).
  const from = parseFrom(env.APP_MAIL_FROM || env.ACADEMY_MAIL_FROM) ?? (provider === "brevo" ? { name: "SOJI", email: env.NEWSLETTER_FROM_EMAIL || "pedro.serra@sojistudio.com" } : null);
  if (provider === "none") return { ok: false, provider, error: "no transactional provider configured" };
  if (provider === "dev") {
    const dir = path.join(process.cwd(), ".mail-outbox");
    await mkdir(dir, { recursive: true });
    const file = path.join(dir, `${Date.now()}-${msg.tag}-${msg.to.replace(/[^a-z0-9@.]/gi, "_")}.html`);
    await writeFile(file, `<!-- to: ${msg.to}\n subject: ${msg.subject} -->\n${msg.html}`);
    return { ok: true, provider, id: path.basename(file) };
  }
  if (provider === "smtp") {
    const [{ sendMailStrict, mailboxCount }] = await Promise.all([import("@/lib/mailer")]);
    // Same budget as the application e-mails: stop before the mailboxes' combined daily limit, never hammer them.
    const sent24h = await prisma.emailLog.count({ where: { status: "SENT", kind: { notIn: BREVO_KINDS }, createdAt: { gte: new Date(Date.now() - 86_400_000) } } }).catch(() => 0);
    if (sent24h >= SMTP_DAILY_PER_MAILBOX * mailboxCount()) return { ok: false, provider, error: "daily mailbox limit reached" };
    const info = await sendMailStrict({ to: msg.to, subject: msg.subject, html: msg.html, text: msg.text, headers: { "Reply-To": "SOJI <info@sojistudio.com>", "X-SOJI-Tag": msg.tag } });
    return { ok: true, provider, id: (info as { messageId?: string } | undefined)?.messageId };
  }
  if (!from) return { ok: false, provider, error: "APP_MAIL_FROM missing" };
  if (provider === "brevo") {
    const res = await fetch("https://api.brevo.com/v3/smtp/email", {
      method: "POST",
      headers: { "api-key": env.BREVO_API_KEY!, "content-type": "application/json", accept: "application/json" },
      body: JSON.stringify({ sender: from, replyTo: { email: "info@sojistudio.com", name: "SOJI" }, to: [{ email: msg.to }], subject: msg.subject, htmlContent: msg.html, textContent: msg.text, tags: [msg.tag] }),
    });
    if (!res.ok) return { ok: false, provider, error: `brevo ${res.status}`, uncertain: res.status >= 500 };
    const j = (await res.json().catch(() => ({}))) as { messageId?: string };
    return { ok: true, provider, id: j.messageId };
  }
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { authorization: `Bearer ${env.RESEND_API_KEY}`, "content-type": "application/json" },
    body: JSON.stringify({ from: `${from.name} <${from.email}>`, to: [msg.to], subject: msg.subject, html: msg.html, text: msg.text, tags: [{ name: "kind", value: msg.tag }] }),
  });
  if (!res.ok) return { ok: false, provider, error: `resend ${res.status}`, uncertain: res.status >= 500 };
  const j = (await res.json().catch(() => ({}))) as { id?: string };
  return { ok: true, provider, id: j.id };
}

export async function sendTransactional(msg: MailMessage, env: NodeJS.ProcessEnv = process.env): Promise<MailResult> {
  const provider = providerFromEnv(env);
  let result: MailResult;
  try {
    result = await deliver(provider, msg, env);
  } catch (e) {
    result = { ok: false, provider, error: e instanceof Error ? e.message : String(e), uncertain: provider !== "dev" && provider !== "none" };
  }
  await prisma.emailLog
    .create({
      data: { to: msg.metadataOnly ? "" : msg.to, kind: `app_${msg.tag}`.slice(0, 190), locale: msg.locale ?? "en", subject: msg.subject.slice(0, 190), applicationIds: "", status: result.ok ? "SENT" : "FAILED", error: msg.metadataOnly ? null : result.error ?? null },
    })
    .catch(() => {});
  if (!result.ok) console.error("[app mail] failed", msg.tag, msg.metadataOnly ? result.provider : result.error);
  return result;
}

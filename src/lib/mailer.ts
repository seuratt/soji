import nodemailer from "nodemailer";

let transporter: ReturnType<typeof nodemailer.createTransport> | null = null;

function getTransporter() {
  if (transporter) return transporter;

  const { SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS } = process.env;
  if (!SMTP_HOST || !SMTP_PORT || !SMTP_USER || !SMTP_PASS) {
    return null;
  }

  transporter = nodemailer.createTransport({
    host: SMTP_HOST,
    port: Number(SMTP_PORT),
    secure: Number(SMTP_PORT) === 465,
    auth: { user: SMTP_USER, pass: SMTP_PASS },
  });

  return transporter;
}

export async function sendMail(opts: { to: string; subject: string; html: string; text: string }) {
  const client = getTransporter();
  if (!client) {
    console.warn("SMTP not configured — skipping email:", opts.subject);
    return;
  }

  const fromName = process.env.SMTP_FROM_NAME || "SOJI";
  const fromAddress = process.env.SMTP_USER;

  await client.sendMail({
    from: `"${fromName}" <${fromAddress}>`,
    to: opts.to,
    subject: opts.subject,
    html: opts.html,
    text: opts.text,
  });
}

type Mailbox = { user: string; transport: ReturnType<typeof nodemailer.createTransport>; blockedUntil: number; authBlockedUntil: number };
let mailboxes: Mailbox[] | null = null;

const BLOCK_MS = 60 * 60 * 1000;
// A rejected login is not retried for a long time: every failed login makes the host lock the mailbox (and the server IP) for longer.
const AUTH_BLOCK_MS = 6 * 60 * 60 * 1000;
const isRateLimit = (err: unknown) =>
  /ratelimit|rate limit|\b451\b|4\.7\.1/i.test(err instanceof Error ? err.message : String(err));

/**
 * The connection dropped before the message was accepted ("Connection closed unexpectedly", reset, timeout, no greeting).
 * Nothing was sent, so it is safe to try again: once on the same mailbox, then on the next one. Seen on 2026-11-25 when an
 * application notice and a CV Review result were lost after a single attempt.
 */
export const isTransientMailError = (err: unknown) => {
  const code = (err as { code?: string } | null)?.code ?? "";
  return /^(ECONNRESET|ETIMEDOUT|ESOCKET|ECONNECTION|EPIPE|ECONNREFUSED|EAI_AGAIN)$/.test(code) ||
    /connection closed|greeting never received|socket hang up|timed? ?out|ECONNRESET|ETIMEDOUT/i.test(err instanceof Error ? err.message : String(err));
};
/** Pause before retrying a dropped connection (tests set it to 0). */
let transientRetryMs = 1500;
export const configureMailRetry = (ms: number) => { transientRetryMs = ms; };

/** Wrong or locked login (535, "Too many failed logins", "Temporarily blacklisted IP/Login Tuple"). */
export const isAuthFailure = (err: unknown) =>
  /\b535\b|authentication failed|invalid login|EAUTH|blacklisted|too many failed logins/i.test(err instanceof Error ? err.message : String(err));
/** True when sending is blocked at the provider (limit reached or login refused): the caller should stop and wait, not keep trying. */
export const isMailBlocked = (err: unknown) => isRateLimit(err) || isAuthFailure(err);

/**
 * The server refused this recipient for good: malformed or unknown address ("504 5.5.2 <x@gmailcom>: Recipient address rejected",
 * 550 5.1.1 user unknown, 553 bad syntax, 501 5.1.3). Retrying never helps, so the caller should stop sending to it.
 * Limits and refused logins are not recipient errors and never count here.
 */
export const isPermanentRecipientError = (err: unknown) => {
  if (isMailBlocked(err) || isTransientMailError(err)) return false;
  const msg = err instanceof Error ? err.message : String(err);
  const responseCode = Number((err as { responseCode?: number } | null)?.responseCode ?? 0);
  const recipientish = /recipient|address|mailbox|user unknown|no such user|does not exist|5\.1\.\d|5\.5\.2|EENVELOPE/i.test(msg) ||
    (err as { code?: string } | null)?.code === "EENVELOPE";
  if (!recipientish) return false;
  return (responseCode >= 500 && responseCode < 600) || /\b5\d\d[ -]5\.\d\.\d/.test(msg) || /\b(550|501|504|553)\b/.test(msg);
};

/** These two always come first, in this order, when configured. Every other mailbox follows in a random order (fixed per process start). */
export const MAILBOX_PRIORITY = ["pedro.serra@sojistudio.com", "info@sojistudio.com"];
/** SMTP_USER/SMTP_PASS, then SMTP_USER_2/SMTP_PASS_2 ... SMTP_USER_12/SMTP_PASS_12. */
const MAX_MAILBOXES = 12;

function shuffle<T>(list: T[]): T[] {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/**
 * Mailboxes that can send, in the order they are tried: the priority ones first (pedro.serra, then info), the rest shuffled.
 * Each mailbox needs its own SMTP_USER_n and SMTP_PASS_n; one without a password is ignored.
 */
function getMailboxes(): Mailbox[] {
  if (mailboxes) return mailboxes;
  const { SMTP_HOST, SMTP_PORT } = process.env;
  mailboxes = [];
  if (!SMTP_HOST || !SMTP_PORT) return mailboxes;
  const creds: { user: string; pass: string }[] = [];
  for (let n = 1; n <= MAX_MAILBOXES; n++) {
    const suffix = n === 1 ? "" : `_${n}`;
    const user = process.env[`SMTP_USER${suffix}`]?.trim();
    const pass = process.env[`SMTP_PASS${suffix}`];
    if (!user || !pass || creds.some((c) => c.user.toLowerCase() === user.toLowerCase())) continue;
    creds.push({ user, pass });
  }
  const rank = (user: string) => MAILBOX_PRIORITY.indexOf(user.toLowerCase());
  const first = creds.filter((c) => rank(c.user) >= 0).sort((x, y) => rank(x.user) - rank(y.user));
  const rest = shuffle(creds.filter((c) => rank(c.user) < 0));
  for (const { user, pass } of [...first, ...rest]) {
    mailboxes.push({
      user,
      blockedUntil: 0,
      authBlockedUntil: 0,
      transport: nodemailer.createTransport({ host: SMTP_HOST, port: Number(SMTP_PORT), secure: Number(SMTP_PORT) === 465, auth: { user, pass } }),
    });
  }
  return mailboxes;
}

/** How many mailboxes can send; each has its own provider daily limit. */
export function mailboxCount() {
  return Math.max(1, getMailboxes().length);
}

/**
 * Hostinger's daily sending limit per mailbox. Owner 2026-12-15: the e-mail plan was upgraded so pedro.serra@ and info@ can
 * send 1,000 a day each; the other mailboxes keep the old ~100. We stop a little below each limit.
 */
export function dailyLimitFor(user: string, env: NodeJS.ProcessEnv = process.env) {
  return MAILBOX_PRIORITY.includes(user.toLowerCase())
    ? Number(env.SMTP_DAILY_PRIORITY_MAILBOX ?? 950)
    : Number(env.SMTP_DAILY_PER_MAILBOX ?? 95);
}

/** Everything the configured mailboxes may send together in 24 hours (newsletter, app e-mail, applications, follow-ups). */
export function smtpDailyCapacity(env: NodeJS.ProcessEnv = process.env) {
  const boxes = getMailboxes();
  if (boxes.length === 0) return 0;
  return boxes.reduce((sum, b) => sum + dailyLimitFor(b.user, env), 0);
}

/**
 * Like sendMail but never silent: throws when SMTP is not configured or sending fails, so callers
 * (follow-up automation) can record the failure. Set MAIL_TRANSPORT=json to capture mail locally.
 * When the primary mailbox hits the provider's rate limit, the send moves to the fallback mailbox
 * and the primary is skipped for an hour.
 */
export async function sendMailStrict(opts: {
  to: string;
  subject: string;
  html: string;
  text: string;
  headers?: Record<string, string>;
  /** Display name for the From header; defaults to SMTP_FROM_NAME. The address is always the mailbox that sends. */
  fromName?: string;
}) {
  const fromName = opts.fromName || process.env.SMTP_FROM_NAME || "SOJI";

  if (process.env.MAIL_TRANSPORT === "json") {
    const fromAddress = process.env.SMTP_USER || "noreply@localhost";
    const t = nodemailer.createTransport({ jsonTransport: true });
    const { fromName: _ignored, ...mail } = opts;
    const info = await t.sendMail({ from: `"${fromName}" <${fromAddress}>`, ...mail });
    console.log("[mail:json]", opts.to, "|", opts.subject);
    return info;
  }

  const boxes = getMailboxes();
  if (boxes.length === 0) throw new Error("SMTP not configured");

  const now = Date.now();
  const usable = boxes.filter((b) => b.authBlockedUntil <= now);
  // Every login was refused recently: do not try again, each attempt would only extend the host's lock.
  if (usable.length === 0) {
    const until = new Date(Math.min(...boxes.map((b) => b.authBlockedUntil))).toISOString();
    throw new Error(`535 authentication failed: all ${boxes.length} mailbox(es) refused their login; not retrying until ${until}`);
  }
  // If every usable mailbox hit its sending limit, still try them in order rather than failing blind.
  const ready = usable.filter((b) => b.blockedUntil <= now);
  const order = ready.length > 0 ? ready : usable;

  let lastErr: unknown;
  const tried: string[] = [];
  const message = (box: Mailbox) => ({
    from: `"${fromName}" <${box.user}>`, to: opts.to, subject: opts.subject, html: opts.html, text: opts.text, headers: opts.headers,
  });
  for (const box of order) {
    for (let attempt = 1; attempt <= 2; attempt++) {
      try {
        return await box.transport.sendMail(message(box));
      } catch (err) {
        lastErr = err;
        const msg = (err instanceof Error ? err.message : String(err)).slice(0, 120);
        if (isTransientMailError(err)) {
          // A dropped connection: one more try on this mailbox, then the next mailbox (not blocked: the limit was not hit).
          if (attempt === 1) { if (transientRetryMs) await new Promise((r) => setTimeout(r, transientRetryMs)); continue; }
          tried.push(`${box.user}: ${msg}`);
          break;
        }
        if (isAuthFailure(err)) box.authBlockedUntil = Date.now() + AUTH_BLOCK_MS;
        else if (isRateLimit(err)) box.blockedUntil = Date.now() + BLOCK_MS;
        else throw err;
        tried.push(`${box.user}: ${msg}`);
        break;
      }
    }
  }
  // Say which mailboxes were tried (and how many exist), so a stalled queue shows whether the extra mailboxes are loaded and what each one answered.
  const detail = `all ${order.length} of ${boxes.length} mailbox(es) refused [${tried.join(" | ")}]`;
  throw new Error(`${lastErr instanceof Error ? lastErr.message : String(lastErr)} -- ${detail}`);
}

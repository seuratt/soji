import { randomBytes } from "node:crypto";
import type { Prisma } from "@prisma/client";
import { prisma } from "./prisma";
import { isMailBlocked, isPermanentRecipientError, mailboxCount, sendMailStrict } from "./mailer";
import { describeLocation } from "./location";
import { localizedPath } from "./seo";
import { EMAIL_TEMPLATES } from "./followup-templates";
import { normalizeLocale } from "@/i18n/config";
import { SITE_URL } from "./site";
import { body, footer, p as ap, pill } from "./mail/apple-layout";
import { GREY, appleDoc, footLink, innerCard as card, link as aLink } from "./mail/apple-extra";

/* ------------------------------------------------------------------ */
/* Policy                                                              */
/* ------------------------------------------------------------------ */

export const BATCH_MINUTES = 15; // wait so several applications by one person go in one email
export const REMINDER_GAP_DAYS = 3; // first reminder 3 days after the email, second 3 days after that
export const MAX_REMINDERS = 2;
/** emailSkipReason for an address the mail server refuses for good: never retried. */
export const INVALID_ADDRESS = "invalid_address";
export const MAX_EMAILS_PER_RUN = 20; // protects the SMTP hourly quota
const FAILED_RETRY_MINUTES = 30;
// Hostinger SMTP refuses after ~90 mails per rolling day. Confirmations may use the whole cap,
// reminders only the part below REMINDER_DAILY_CAP, so a new applicant is never starved by reminders.
export const DAILY_CAP = 80;
export const REMINDER_DAILY_CAP = 60;
const RATE_LIMIT_PAUSE_MINUTES = 60;
// Rate limit or refused login: stop for a while. Retrying a refused login only makes the host lock the mailbox for longer.
const isRateLimit = isMailBlocked;
const SEND_SPACING_MS = 2500;

export type Mode = "off" | "dry-run" | "on";
export const MODES: Mode[] = ["off", "dry-run", "on"];

const MIN = 60_000;
const DAY = 24 * 60 * MIN;

/* ------------------------------------------------------------------ */
/* Settings                                                            */
/* ------------------------------------------------------------------ */

async function getSetting(key: string) {
  return (await prisma.appSetting.findUnique({ where: { key } }))?.value ?? null;
}
async function setSetting(key: string, value: string) {
  await prisma.appSetting.upsert({ where: { key }, create: { key, value }, update: { value } });
}

export async function getMode(): Promise<Mode> {
  const v = await getSetting("autoEmailMode");
  return MODES.includes(v as Mode) ? (v as Mode) : "off";
}
export async function setMode(mode: Mode) {
  await setSetting("autoEmailMode", mode);
}
export async function getLastRun(): Promise<{ at: string; summary: RunSummary } | null> {
  const v = await getSetting("autoEmailLastRun");
  if (!v) return null;
  try {
    return JSON.parse(v);
  } catch {
    return null;
  }
}

/* ------------------------------------------------------------------ */
/* Data access                                                         */
/* ------------------------------------------------------------------ */

const APP_SELECT = {
  id: true,
  firstName: true,
  email: true,
  locale: true,
  token: true,
  status: true,
  createdAt: true,
  emailSentAt: true,
  emailSkipReason: true,
  reminderCount: true,
  lastReminderAt: true,
  clickedAt: true,
  completedAt: true,
  remindersOptOut: true,
  jobId: true,
  job: {
    select: {
      id: true,
      slug: true,
      company: true,
      location: true,
      remote: true,
      active: true,
      expiresAt: true,
      translations: { select: { locale: true, title: true } },
    },
  },
} satisfies Prisma.JobApplicationSelect;

export type FollowupApp = Prisma.JobApplicationGetPayload<{ select: typeof APP_SELECT }>;

function jobIsOpen(job: FollowupApp["job"], now = new Date()) {
  return job.active && (!job.expiresAt || job.expiresAt > now);
}

function titleFor(app: FollowupApp, locale: string) {
  const t = app.job.translations;
  return t.find((x) => x.locale === locale)?.title ?? t.find((x) => x.locale === "en")?.title ?? app.job.slug;
}

function platformOf(company: string) {
  if (/mercor/i.test(company)) return "Mercor";
  if (/micro1/i.test(company)) return "Micro1";
  return company;
}

function normLocale(l: string) {
  const n = normalizeLocale(l);
  return n in EMAIL_TEMPLATES ? n : "en"; // English until a language has its email texts
}

export function newToken() {
  // 18 random bytes, URL-safe
  return randomBytes(18).toString("base64url");
}

async function ensureToken(app: FollowupApp) {
  if (app.token) return app.token;
  const token = newToken();
  await prisma.jobApplication.update({ where: { id: app.id }, data: { token } });
  return token;
}

/* ------------------------------------------------------------------ */
/* Email content (EN / PT / ES)                                        */
/* ------------------------------------------------------------------ */

type Item = {
  title: string;
  platform: string;
  goUrl: string;
  doneUrl: string;
  note?: string; // eligibility notice for restricted roles
};

const esc = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

const fill = (s: string, v: Record<string, string>) => s.replace(/\{(\w+)\}/g, (_, k) => v[k] ?? "");

function texts(locale: string) {
  const x = EMAIL_TEMPLATES[locale] ?? EMAIL_TEMPLATES.en;
  return {
    hi: (n: string) => fill(x.hi, { n }),
    confSubjectOne: (t: string) => fill(x.confSubjectOne, { t }),
    confSubjectMany: x.confSubjectMany,
    thanksOne: (t: string) => fill(x.thanksOne, { t }),
    thanksMany: x.thanksMany,
    askOne: (p: string) => fill(x.askOne, { p }),
    askMany: (p: string) => fill(x.askMany, { p }),
    apply: (p: string) => fill(x.apply, { p }),
    done: x.done,
    doneOne: x.doneOne,
    note: (where: string) => fill(x.note, { where }),
    alreadyDone: x.alreadyDone,
    questions: x.questions,
    regards: x.regards,
    remSubjectOne: (t: string, last: boolean) => fill(last ? x.remSubjectOneLast : x.remSubjectOneFirst, { t }),
    remSubjectMany: (last: boolean) => (last ? x.remSubjectManyLast : x.remSubjectManyFirst),
    remOne: (t: string, p: string) => fill(x.remOne, { t, p }),
    remMany: x.remMany,
    cont: (p: string) => fill(x.cont, { p }),
    footer: x.footer,
    cvLine: x.cvLine,
    cvCta: x.cvCta,
    stop: x.stop,
  };
}

const SIGNATURE = ["Pedro Serra | Sojistudio", "pedro.serra@sojistudio.com", "www.hiring.sojistudio.com"];

export function buildEmail(args: {
  kind: "CONFIRMATION" | "REMINDER";
  locale: string;
  firstName: string;
  items: Item[];
  stopUrl: string;
  reminderNumber?: number; // 1 or 2
}) {
  const L = normLocale(args.locale);
  const t = texts(L);
  const { items, firstName, stopUrl } = args;
  const one = items.length === 1;
  const platforms = [...new Set(items.map((i) => i.platform))].join(" / ");
  const last = args.kind === "REMINDER" && args.reminderNumber === MAX_REMINDERS;

  let subject: string;
  let intro: string;
  let ask: string | null = null;
  if (args.kind === "CONFIRMATION") {
    subject = one ? t.confSubjectOne(items[0].title) : t.confSubjectMany;
    intro = one ? t.thanksOne(items[0].title) : t.thanksMany;
    ask = one ? t.askOne(items[0].platform) : t.askMany(platforms);
  } else {
    subject = one ? t.remSubjectOne(items[0].title, last) : t.remSubjectMany(last);
    intro = one ? t.remOne(items[0].title, items[0].platform) : t.remMany;
  }

  // Apple e-mail design (apple-layout.ts): dark pill for the main action, blue text links, soft cards.
  const btn = (url: string, label: string) => `<div style="padding:6px 0 18px">${pill(url, esc(label))}</div>`;
  const link = (url: string, label: string) => aLink(url, esc(label));
  const tp = (html: string, o: { color?: string; mb?: number } = {}) => ap(html, { size: 16, color: o.color, mb: o.mb ?? 14 });

  const applyLabel = (i: Item) => (args.kind === "REMINDER" ? t.cont(i.platform) : t.apply(i.platform));

  let htmlItems: string;
  let textItems: string;
  if (one) {
    const i = items[0];
    htmlItems = `${btn(i.goUrl, applyLabel(i))}${i.note ? tp(esc(i.note), { color: GREY }) : ""}${tp(`${esc(t.alreadyDone)} ${link(i.doneUrl, t.done)}`, { color: GREY })}`;
    textItems = `${applyLabel(i)}: ${i.goUrl}${i.note ? `\n${i.note}` : ""}\n\n${t.alreadyDone} ${t.done}: ${i.doneUrl}`;
  } else {
    htmlItems = items
      .map((i) =>
        card(
          ap(`<b>${esc(i.title)}</b>`, { size: 16, mb: 6 }) +
            ap(`${link(i.goUrl, applyLabel(i))} &nbsp;·&nbsp; <span style="color:${GREY};">${link(i.doneUrl, t.doneOne)}</span>`, { size: 15, mb: i.note ? 6 : 0 }) +
            (i.note ? ap(esc(i.note), { size: 14, color: GREY, mb: 0 }) : ""),
        ),
      )
      .join("");
    textItems = items
      .map((i) => `- ${i.title}\n  ${applyLabel(i)}: ${i.goUrl}\n  ${t.doneOne}: ${i.doneUrl}${i.note ? `\n  ${i.note}` : ""}`)
      .join("\n");
  }

  // A quiet invitation to the free CV check: the application stays the main action above it.
  const cvUrl = `${SITE_URL}${localizedPath(L, "cv-review")}?src=email-apply`;
  const cvHtml = `<div style="height:6px"></div>${card(ap(`${esc(t.cvLine)} ${link(cvUrl, t.cvCta)}`, { size: 15, mb: 0 }))}<div style="height:6px"></div>`;

  const html = appleDoc({
    lang: L,
    rows: [
      body(
        tp(esc(t.hi(firstName))) +
          tp(esc(intro)) +
          (ask ? tp(esc(ask)) : "") +
          htmlItems +
          cvHtml +
          tp(esc(t.questions)) +
          tp(`${esc(t.regards)}<br>${SIGNATURE.map(esc).join("<br>")}`, { mb: 0 }),
        "28px 40px 8px",
      ),
      footer([`${esc(t.footer)} ${footLink(stopUrl, esc(t.stop))}`]),
    ],
  });

  const text = [
    t.hi(firstName),
    "",
    intro,
    ...(ask ? ["", ask] : []),
    "",
    textItems,
    "",
    `${t.cvLine} ${cvUrl}`,
    "",
    t.questions,
    "",
    t.regards,
    ...SIGNATURE,
    "",
    "--",
    `${t.footer} ${t.stop}: ${stopUrl}`,
  ].join("\n");

  return { subject, html, text };
}

function buildItems(apps: FollowupApp[], locale: string): Item[] {
  return apps.map((a) => {
    const place = describeLocation(a.job.location, a.job.remote, locale);
    const note =
      a.job.remote && !place.worldwide ? texts(normLocale(locale)).note(place.label) : undefined;
    return {
      title: titleFor(a, locale),
      platform: platformOf(a.job.company),
      goUrl: `${SITE_URL}/go/${a.token}`,
      doneUrl: `${SITE_URL}${localizedPath(normLocale(locale), `done/${a.token}`)}`,
      note,
    };
  });
}

/* ------------------------------------------------------------------ */
/* Processor                                                           */
/* ------------------------------------------------------------------ */

export type RunSummary = {
  mode: Mode;
  confirmationsSent: number;
  remindersSent: number;
  dryRun: number;
  failed: number;
  skipped: number;
  note?: string;
};

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function logEmail(data: {
  to: string;
  kind: string;
  locale: string;
  subject: string;
  ids: string[];
  status: "SENT" | "FAILED" | "DRY_RUN";
  error?: string;
}) {
  await prisma.emailLog.create({
    data: {
      to: data.to,
      kind: data.kind,
      locale: data.locale,
      subject: data.subject.slice(0, 190),
      applicationIds: JSON.stringify(data.ids),
      status: data.status,
      error: data.error?.slice(0, 2000),
    },
  });
}

function groupByEmail(apps: FollowupApp[]) {
  const m = new Map<string, FollowupApp[]>();
  for (const a of apps) {
    const k = a.email.toLowerCase();
    const list = m.get(k) ?? [];
    list.push(a);
    m.set(k, list);
  }
  return m;
}

/**
 * Sends (or, in dry-run, records) confirmation and reminder emails.
 *  - force: ignore the batch window (admin "send now")
 *  - sendReal: send even when mode is not "on" (explicit admin action)
 *  - onlyEmail: restrict to one address (admin "send now" on a row)
 */
export async function runFollowups(opts: { force?: boolean; sendReal?: boolean; onlyEmail?: string } = {}) {
  const mode = await getMode();
  const summary: RunSummary = { mode, confirmationsSent: 0, remindersSent: 0, dryRun: 0, failed: 0, skipped: 0 };
  const real = mode === "on" || !!opts.sendReal;
  if (mode === "off" && !opts.sendReal) {
    summary.note = "Automation is off";
    await saveRun(summary);
    return summary;
  }

  const now = new Date();
  const cutoff = new Date(now.getTime() - (opts.force ? 0 : BATCH_MINUTES) * MIN);

  if (real) {
    const pausedUntil = await getSetting("autoEmailPausedUntil");
    if (pausedUntil && new Date(pausedUntil) > now && !opts.force) {
      summary.note = `Paused until ${pausedUntil} (SMTP rate limit)`;
      await saveRun(summary);
      return summary;
    }
    await backfillNeverEmailed();
  }

  const sentLast24h = real
    ? await prisma.emailLog.count({
        // App e-mail (app_*) goes through Brevo since 2026-12-09, so it does not use the mailboxes' quota.
        where: { status: "SENT", kind: { notIn: ["newsletter", "NEWSLETTER"] }, NOT: { kind: { startsWith: "app_" } }, createdAt: { gt: new Date(now.getTime() - DAY) } },
      })
    : 0;
  let budget = Math.max(0, Math.min(MAX_EMAILS_PER_RUN, DAILY_CAP * mailboxCount() - sentLast24h));
  let sentNow = sentLast24h;
  let limited = false;
  const pauseForRateLimit = async () => {
    limited = true;
    summary.note = "SMTP blocked (rate limit or refused login); paused";
    await setSetting("autoEmailPausedUntil", new Date(now.getTime() + RATE_LIMIT_PAUSE_MINUTES * MIN).toISOString());
  };

  /* ---- 1. confirmations ---- */
  const pending = await prisma.jobApplication.findMany({
    where: {
      autoEmail: true,
      emailSentAt: null,
      emailSkipReason: null,
      createdAt: { lte: cutoff },
      ...(opts.onlyEmail ? { email: opts.onlyEmail } : {}),
    },
    select: APP_SELECT,
    orderBy: { createdAt: "desc" }, // newest applicants first; the old backfill waits for spare quota
  });

  for (const [email, group] of groupByEmail(pending)) {
    if (budget <= 0 || limited) break;

    // A job that closed while the email waited (SMTP limit, retries) still gets its confirmation:
    // the person applied and must hear back.
    const open = group;

    // already emailed for the same job (e.g. applied twice) -> do not repeat
    const already = await prisma.jobApplication.findMany({
      where: { email, emailSentAt: { not: null }, jobId: { in: open.map((a) => a.jobId) } },
      select: { jobId: true },
    });
    const sentJobs = new Set(already.map((x) => x.jobId));
    const seen = new Set<string>();
    const toSend: FollowupApp[] = [];
    for (const a of open) {
      if (sentJobs.has(a.jobId) || seen.has(a.jobId)) {
        await prisma.jobApplication.update({
          where: { id: a.id },
          data: { emailSkipReason: "duplicate", status: a.status === "NEW" ? "CONTACTED" : undefined },
        });
        summary.skipped++;
      } else {
        seen.add(a.jobId);
        toSend.push(a);
      }
    }
    if (toSend.length === 0) continue;

    for (const a of toSend) a.token = await ensureToken(a);
    const locale = normLocale(toSend[toSend.length - 1].locale);
    const ids = toSend.map((a) => a.id);
    const built = buildEmail({
      kind: "CONFIRMATION",
      locale,
      firstName: toSend[0].firstName.trim().split(/\s+/)[0] || toSend[0].firstName,
      items: buildItems(toSend, locale),
      stopUrl: `${SITE_URL}${localizedPath(locale, `stop/${toSend[0].token}`)}`,
    });

    if (!real) {
      const sig = JSON.stringify(ids);
      const exists = await prisma.emailLog.findFirst({ where: { status: "DRY_RUN", applicationIds: sig } });
      if (!exists) {
        await logEmail({ to: email, kind: "CONFIRMATION", locale, subject: built.subject, ids, status: "DRY_RUN" });
        summary.dryRun++;
      }
      continue;
    }

    // do not hammer a failing recipient / SMTP
    const recentFail = await prisma.emailLog.findFirst({
      where: { to: email, status: "FAILED", createdAt: { gt: new Date(now.getTime() - FAILED_RETRY_MINUTES * MIN) } },
    });
    if (recentFail && !opts.force) continue;

    try {
      await sendMailStrict({
        to: email,
        subject: built.subject,
        html: built.html,
        text: built.text,
        headers: { "List-Unsubscribe": `<${SITE_URL}${localizedPath(locale, `stop/${toSend[0].token}`)}>` },
      });
      await prisma.jobApplication.updateMany({
        where: { id: { in: ids } },
        data: { emailSentAt: new Date() },
      });
      await prisma.jobApplication.updateMany({
        where: { id: { in: ids }, status: { in: ["NEW", "REVIEWED"] } },
        data: { status: "CONTACTED" },
      });
      await logEmail({ to: email, kind: "CONFIRMATION", locale, subject: built.subject, ids, status: "SENT" });
      summary.confirmationsSent++;
      sentNow++;
    } catch (err) {
      await logEmail({
        to: email,
        kind: "CONFIRMATION",
        locale,
        subject: built.subject,
        ids,
        status: "FAILED",
        error: err instanceof Error ? err.message : String(err),
      });
      summary.failed++;
      if (isRateLimit(err)) await pauseForRateLimit();
      // The address itself is refused (e.g. "504 5.5.2" for "name@gmailcom"): stop, or every cron run retries it.
      else if (isPermanentRecipientError(err)) {
        await prisma.jobApplication.updateMany({ where: { id: { in: ids } }, data: { emailSkipReason: INVALID_ADDRESS } });
      }
    }
    budget--;
    await sleep(process.env.MAIL_TRANSPORT === "json" ? 0 : SEND_SPACING_MS);
  }

  /* ---- 2. reminders (max 2, every 3 days, only while nothing was clicked/completed) ---- */
  if (!opts.onlyEmail && !limited) {
    budget = Math.max(0, Math.min(budget, REMINDER_DAILY_CAP * mailboxCount() - sentNow));
    const due = await prisma.jobApplication.findMany({
      where: {
        autoEmail: true,
        emailSentAt: { not: null, lte: new Date(now.getTime() - REMINDER_GAP_DAYS * DAY) },
        clickedAt: null,
        completedAt: null,
        remindersOptOut: false,
        reminderCount: { lt: MAX_REMINDERS },
        OR: [{ lastReminderAt: null }, { lastReminderAt: { lte: new Date(now.getTime() - REMINDER_GAP_DAYS * DAY) } }],
        ...(opts.onlyEmail ? { email: opts.onlyEmail } : {}),
      },
      select: APP_SELECT,
      orderBy: { emailSentAt: "asc" },
    });

    for (const [email, group] of groupByEmail(due)) {
      if (budget <= 0 || limited) break;
      const open = group.filter((a) => jobIsOpen(a.job, now));
      // jobs that closed meanwhile: stop reminding about them
      const closed = group.filter((a) => !jobIsOpen(a.job, now));
      if (closed.length && real) {
        await prisma.jobApplication.updateMany({
          where: { id: { in: closed.map((a) => a.id) } },
          data: { reminderCount: MAX_REMINDERS },
        });
      }
      if (open.length === 0) continue;
      for (const a of open) a.token = await ensureToken(a);
      const locale = normLocale(open[open.length - 1].locale);
      const ids = open.map((a) => a.id);
      const number = Math.max(...open.map((a) => a.reminderCount)) + 1;
      const built = buildEmail({
        kind: "REMINDER",
        locale,
        firstName: open[0].firstName.trim().split(/\s+/)[0] || open[0].firstName,
        items: buildItems(open, locale),
        stopUrl: `${SITE_URL}${localizedPath(locale, `stop/${open[0].token}`)}`,
        reminderNumber: number,
      });

      if (!real) {
        const sig = JSON.stringify(ids);
        const exists = await prisma.emailLog.findFirst({ where: { status: "DRY_RUN", kind: "REMINDER", applicationIds: sig } });
        if (!exists) {
          await logEmail({ to: email, kind: "REMINDER", locale, subject: built.subject, ids, status: "DRY_RUN" });
          summary.dryRun++;
        }
        continue;
      }

      const recentFail = await prisma.emailLog.findFirst({
        where: { to: email, status: "FAILED", createdAt: { gt: new Date(now.getTime() - FAILED_RETRY_MINUTES * MIN) } },
      });
      if (recentFail) continue;

      try {
        await sendMailStrict({
          to: email,
          subject: built.subject,
          html: built.html,
          text: built.text,
          headers: { "List-Unsubscribe": `<${SITE_URL}${localizedPath(locale, `stop/${open[0].token}`)}>` },
        });
        await prisma.jobApplication.updateMany({
          where: { id: { in: ids } },
          data: { reminderCount: { increment: 1 }, lastReminderAt: new Date() },
        });
        await logEmail({ to: email, kind: "REMINDER", locale, subject: built.subject, ids, status: "SENT" });
        summary.remindersSent++;
        sentNow++;
      } catch (err) {
        await logEmail({
          to: email,
          kind: "REMINDER",
          locale,
          subject: built.subject,
          ids,
          status: "FAILED",
          error: err instanceof Error ? err.message : String(err),
        });
        summary.failed++;
        if (isRateLimit(err)) await pauseForRateLimit();
        else if (isPermanentRecipientError(err)) {
          await prisma.jobApplication.updateMany({ where: { id: { in: ids } }, data: { reminderCount: MAX_REMINDERS } });
        }
      }
      budget--;
      await sleep(process.env.MAIL_TRANSPORT === "json" ? 0 : SEND_SPACING_MS);
    }
  }

  await saveRun(summary);
  return summary;
}

/**
 * One-off: people who applied before the automation (autoEmail=false) or whose only application was skipped
 * because the job closed never got a reply. Put them in the normal confirmation queue, with reminders off.
 * Idempotent; runs only once the flag is set.
 */
async function backfillNeverEmailed() {
  if ((await getSetting("neverEmailedBackfillDone")) === "1") return;
  const emailed = await prisma.jobApplication.findMany({ where: { emailSentAt: { not: null } }, select: { email: true }, distinct: ["email"] });
  const emailedSet = emailed.map((x) => x.email);
  const data = { autoEmail: true, emailSkipReason: null, reminderCount: MAX_REMINDERS };
  await prisma.jobApplication.updateMany({
    where: { emailSentAt: null, OR: [{ autoEmail: false }, { emailSkipReason: "job_unavailable" }], email: { notIn: emailedSet } },
    data,
  });
  await setSetting("neverEmailedBackfillDone", "1");
}

async function saveRun(summary: RunSummary) {
  await setSetting("autoEmailLastRun", JSON.stringify({ at: new Date().toISOString(), summary }));
}

/* ------------------------------------------------------------------ */
/* Read models for the admin page                                      */
/* ------------------------------------------------------------------ */

/** Rows of the History tab. The totals above it are counted in the database, so they do not depend on this. */
export const HISTORY_ROWS = 300;

export async function getFollowupOverview() {
  // Weekly-digest sends have their own analytics on the Newsletter page; keep this list about application emails.
  const notDigest = { kind: { notIn: ["newsletter", "NEWSLETTER"] } };
  const [apps, logs, logsTotal, lastSent, lastFailed] = await Promise.all([
    // Every application with automation on, not only the latest ones: the totals and the percentages are computed from this list.
    // APP_SELECT leaves out the resume file, so the rows stay small.
    prisma.jobApplication.findMany({
      where: { autoEmail: true },
      select: APP_SELECT,
      orderBy: { createdAt: "desc" },
    }),
    prisma.emailLog.findMany({ where: notDigest, orderBy: { createdAt: "desc" }, take: HISTORY_ROWS }),
    prisma.emailLog.count({ where: notDigest }),
    prisma.emailLog.findFirst({ where: { ...notDigest, status: "SENT" }, orderBy: { createdAt: "desc" }, select: { createdAt: true } }),
    prisma.emailLog.findFirst({ where: { ...notDigest, status: { not: "SENT" } }, orderBy: { createdAt: "desc" }, select: { createdAt: true, error: true } }),
  ]);

  const total = apps.length;
  const emailed = apps.filter((a) => a.emailSentAt).length;
  const clicked = apps.filter((a) => a.clickedAt).length;
  const completed = apps.filter((a) => a.completedAt).length;
  const remindersSent = apps.reduce((n, a) => n + a.reminderCount, 0);
  const optOut = new Set(apps.filter((a) => a.remindersOptOut).map((a) => a.email.toLowerCase())).size;
  const engaged = apps.filter((a) => a.clickedAt || a.completedAt).length;

  const byPlatform = new Map<string, { applications: number; emailed: number; clicked: number; completed: number }>();
  for (const a of apps) {
    const p = platformOf(a.job.company);
    const r = byPlatform.get(p) ?? { applications: 0, emailed: 0, clicked: 0, completed: 0 };
    r.applications++;
    if (a.emailSentAt) r.emailed++;
    if (a.clickedAt) r.clicked++;
    if (a.completedAt) r.completed++;
    byPlatform.set(p, r);
  }

  const now = Date.now();
  const queue = apps
    .filter((a) => (!a.emailSentAt && !a.emailSkipReason) || (a.emailSentAt && !a.clickedAt && !a.completedAt && !a.remindersOptOut && a.reminderCount < MAX_REMINDERS))
    .map((a) => {
      const pendingConfirmation = !a.emailSentAt;
      const dueAt = pendingConfirmation
        ? a.createdAt.getTime() + BATCH_MINUTES * MIN
        : (a.lastReminderAt ?? a.emailSentAt!).getTime() + REMINDER_GAP_DAYS * DAY;
      return {
        id: a.id,
        email: a.email,
        name: a.firstName,
        job: titleFor(a, "en"),
        platform: platformOf(a.job.company),
        step: pendingConfirmation ? "Confirmation" : `Reminder ${a.reminderCount + 1}`,
        dueAt: new Date(dueAt).toISOString(),
        overdue: dueAt <= now,
        locale: a.locale,
        jobOpen: jobIsOpen(a.job),
      };
    })
    .sort((x, y) => x.dueAt.localeCompare(y.dueAt));

  const overdue = queue.filter((q) => q.overdue).length;
  const health = {
    overdue,
    lastSentAt: lastSent?.createdAt.toISOString() ?? null,
    lastFailure: lastFailed ? { at: lastFailed.createdAt.toISOString(), error: (lastFailed.error ?? "").slice(0, 160) } : null,
  };

  return {
    stats: { total, emailed, clicked, completed, remindersSent, optOut, engaged },
    health,
    logsTotal,
    byPlatform: [...byPlatform.entries()].map(([platform, v]) => ({ platform, ...v })),
    queue,
    logs: logs.map((l) => ({
      id: l.id,
      to: l.to,
      kind: l.kind.toUpperCase(),
      locale: l.locale,
      subject: l.subject,
      status: l.status.toUpperCase(),
      error: l.error,
      createdAt: l.createdAt.toISOString(),
      count: (() => {
        try {
          return (JSON.parse(l.applicationIds) as string[]).length;
        } catch {
          return 0;
        }
      })(),
    })),
  };
}


/** Privacy policy: application data (CV included) and email logs are deleted 12 months after creation. */
export const RETENTION_MONTHS = 12;

export async function purgeExpiredApplications(now = new Date()) {
  const cutoff = new Date(now);
  cutoff.setMonth(cutoff.getMonth() - RETENTION_MONTHS);
  const applications = await prisma.jobApplication.deleteMany({ where: { createdAt: { lt: cutoff } } });
  const emailLogs = await prisma.emailLog.deleteMany({ where: { createdAt: { lt: cutoff } } });
  return { applications: applications.count, emailLogs: emailLogs.count };
}

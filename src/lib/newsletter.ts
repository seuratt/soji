import { randomUUID } from "node:crypto";
import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { getActiveJobs } from "@/lib/jobs";
import { absoluteUrl } from "@/lib/site";
import { localizedPath } from "@/lib/seo";
import { formatSalary } from "@/lib/utils";
import { describeLocation } from "@/lib/location";
import { renderDigest, type DigestJob } from "@/lib/newsletter-templates";
import { storyFor } from "@/lib/newsletter-stories";
import { NO_PREFS, alertSummary, hasPrefs, matchesPrefs, orderByReach, prefsFromRow, type AlertPrefs } from "@/lib/alerts";

type Mode = "off" | "dry-run" | "on";

/** NEWSLETTER_MODE env: off (default) | dry-run (counts only) | on (sends, see newsletterProvider). */
export function getNewsletterMode(): Mode {
  const m = (process.env.NEWSLETTER_MODE ?? "off").toLowerCase();
  return m === "on" || m === "dry-run" ? m : "off";
}

/**
 * Where newsletter e-mail goes (digest, welcome/day-3, campaigns, lead magnet). Owner decision 2026-12-15: the Hostinger
 * mailboxes, so Brevo's free 300 a day stays for the Supabase sign-in codes. NEWSLETTER_PROVIDER=brevo brings Brevo back.
 */
export function newsletterProvider(env: NodeJS.ProcessEnv = process.env): "smtp" | "brevo" {
  const p = (env.NEWSLETTER_PROVIDER ?? "").toLowerCase();
  if (p === "brevo") return "brevo";
  if (p === "smtp" || env.MAIL_TRANSPORT === "json") return "smtp";
  return env.SMTP_HOST && env.SMTP_USER ? "smtp" : "brevo";
}

/** Newsletter e-mails per day (digest + welcome/day-3 + campaigns). Brevo free plan: 300/day; Hostinger: 1,000 per main mailbox. */
export const DAILY_LIMIT = Number(process.env.NEWSLETTER_DAILY_LIMIT ?? (newsletterProvider() === "smtp" ? 600 : 280));
const MAX_JOBS = 10;
const NEW_DAYS = 7;

/** Most recent Tuesday 10:00 UTC. Subscribers not mailed since then are "due"; sending spills over days. */
export function currentWeekStart(now = new Date()) {
  const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate(), 10, 0, 0));
  const back = (now.getUTCDay() - 2 + 7) % 7; // 2 = Tuesday
  d.setUTCDate(d.getUTCDate() - back);
  if (d > now) d.setUTCDate(d.getUTCDate() - 7);
  return d;
}

/** The current edition's date and, when there is one in this language, its story. */
function editionContent(locale: string, now = new Date()) {
  const weekStart = currentWeekStart(now);
  return { edition: weekStart, story: storyFor(editionKey(weekStart), locale) };
}

export function unsubscribeUrl(locale: string, token: string) {
  return absoluteUrl(localizedPath(locale, `unsubscribe/${token}`));
}

export function manageUrl(locale: string, token: string) {
  return absoluteUrl(localizedPath(locale, `alerts/${token}`));
}

type Candidate = { job: DigestJob; match: Parameters<typeof matchesPrefs>[0] };

/** Roles added in the last 7 days for a locale, highest paid first (before any subscriber filter). */
async function candidates(locale: string, now: Date): Promise<Candidate[]> {
  const since = new Date(now.getTime() - NEW_DAYS * 86_400_000);
  const jobs = (await getActiveJobs(locale)).filter((j) => j.createdAt >= since);
  jobs.sort((a, b) => (b.salaryMax ?? b.salaryMin ?? 0) - (a.salaryMax ?? a.salaryMin ?? 0));
  return jobs.map((j) => {
    const place = describeLocation(j.location, j.remote, locale);
    return {
      job: {
        slug: j.slug,
        addedAt: j.createdAt,
        title: j.translation?.title ?? j.slug,
        company: j.company,
        pay: formatSalary(j.salaryMin, j.salaryMax, j.salaryCurrency),
        where: j.remote ? place.shortLabel : place.label,
      },
      match: { categories: j.categories, salaryMin: j.salaryMin, salaryMax: j.salaryMax, location: j.location, remote: j.remote },
    };
  });
}

/** Jobs that fit the alert, highest paid first; without a country, roles open to more countries come first (T2). */
export function select(all: Candidate[], prefs: AlertPrefs): DigestJob[] {
  const fit = all.filter((c) => matchesPrefs(c.match, prefs));
  return (prefs.country ? fit : orderByReach(fit, (c) => c.match)).slice(0, MAX_JOBS).map((c) => c.job);
}

/** The jobs of the digest for a locale and (optionally) a subscriber's alert preferences. */
export async function digestJobs(locale: string, now = new Date(), prefs: AlertPrefs = NO_PREFS): Promise<DigestJob[]> {
  return select(await candidates(locale, now), prefs);
}

/** HTML preview for the admin (uses a placeholder unsubscribe link). */
export async function previewDigest(locale: string) {
  const jobs = await digestJobs(locale);
  return {
    count: jobs.length,
    ...renderDigest({ locale, jobs, unsubscribeUrl: unsubscribeUrl(locale, "preview"), manageUrl: manageUrl(locale, "preview"), byReach: true, askPrefs: true, ...editionContent(locale) }),
  };
}

/** Edition key of a digest: the Tuesday (UTC date) that starts its week, e.g. "2026-10-20". */
export function editionKey(weekStart: Date) {
  return weekStart.toISOString().slice(0, 10);
}

export async function sendViaBrevo(opts: { to: string; subject: string; html: string; text: string; unsubscribe: string; edition?: string; tags?: string[] }): Promise<{ messageId: string | null }> {
  const apiKey = process.env.BREVO_API_KEY;
  if (!apiKey) throw new Error("BREVO_API_KEY is not set");
  const fromEmail = process.env.NEWSLETTER_FROM_EMAIL ?? "pedro.serra@sojistudio.com";
  const res = await fetch("https://api.brevo.com/v3/smtp/email", {
    method: "POST",
    headers: { "api-key": apiKey, "content-type": "application/json", accept: "application/json" },
    body: JSON.stringify({
      sender: { name: process.env.NEWSLETTER_FROM_NAME ?? "SOJI", email: fromEmail },
      replyTo: { email: "info@sojistudio.com", name: "SOJI" },
      to: [{ email: opts.to }],
      subject: opts.subject,
      htmlContent: opts.html,
      textContent: opts.text,
      headers: {
        "List-Unsubscribe": `<${opts.unsubscribe}>, <mailto:info@sojistudio.com?subject=unsubscribe>`,
        "List-Unsubscribe-Post": "List-Unsubscribe=One-Click",
      },
      tags: opts.tags ?? (opts.edition ? ["weekly-digest", `digest-${opts.edition}`] : ["weekly-digest"]),
    }),
    signal: AbortSignal.timeout(20_000),
  });
  if (!res.ok) {
    const body = await res.text().catch(() => "");
    const err = new Error(`Brevo ${res.status}: ${body.slice(0, 200)}`) as Error & { status?: number };
    err.status = res.status;
    throw err;
  }
  const data = (await res.json().catch(() => null)) as { messageId?: string } | null;
  return { messageId: data?.messageId ?? null };
}

type NewsletterMail = { to: string; subject: string; html: string; text: string; unsubscribe: string; edition?: string; tags?: string[] };

/**
 * Sends one newsletter e-mail through the chosen provider. Errors carry `status` like Brevo's (429 when the mailboxes are at
 * their limit or refuse the login), so the send loops stop on the same condition whichever provider is used.
 */
export async function sendNewsletterMail(opts: NewsletterMail): Promise<{ messageId: string | null }> {
  if (newsletterProvider() === "brevo") return sendViaBrevo(opts);
  const { sendMailStrict, isMailBlocked } = await import("@/lib/mailer");
  const tags = opts.tags ?? (opts.edition ? ["weekly-digest", `digest-${opts.edition}`] : ["weekly-digest"]);
  try {
    const info = await sendMailStrict({
      to: opts.to,
      subject: opts.subject,
      html: opts.html,
      text: opts.text,
      fromName: process.env.NEWSLETTER_FROM_NAME ?? "SOJI",
      headers: {
        "Reply-To": "SOJI <info@sojistudio.com>",
        "List-Unsubscribe": `<${opts.unsubscribe}>, <mailto:info@sojistudio.com?subject=unsubscribe>`,
        "List-Unsubscribe-Post": "List-Unsubscribe=One-Click",
        "X-SOJI-Tag": tags.join(","),
      },
    });
    return { messageId: (info as { messageId?: string } | undefined)?.messageId ?? null };
  } catch (err) {
    const e = (err instanceof Error ? err : new Error(String(err))) as Error & { status?: number };
    if (isMailBlocked(err)) e.status = 429;
    throw e;
  }
}

/** Admin test: send the current digest to one address (no DB state touched). */
export async function sendTestDigest(to: string, locale = "en") {
  const jobs = await digestJobs(locale);
  const unsub = unsubscribeUrl(locale, "test");
  const mail = renderDigest({ locale, jobs, unsubscribeUrl: unsub, manageUrl: manageUrl(locale, "test"), byReach: true, askPrefs: true, ...editionContent(locale) });
  await sendNewsletterMail({ to, subject: `[TEST] ${mail.subject}`, html: mail.html, text: mail.text, unsubscribe: unsub });
}

export type NewsletterSummary = {
  mode: Mode;
  due: number;
  sent: number;
  failed: number;
  /** dry-run only: due subscribers that would get an email / that have no matching role this week. */
  wouldSend?: number;
  noMatch?: number;
  note?: string;
};

export async function runNewsletter(now = new Date()): Promise<NewsletterSummary> {
  const mode = getNewsletterMode();
  const summary: NewsletterSummary = { mode, due: 0, sent: 0, failed: 0 };
  if (mode === "off") return summary;

  const weekStart = currentWeekStart(now);
  const edition = editionKey(weekStart);
  const dueWhere: Prisma.NewsletterSubscriberWhereInput = {
    unsubscribedAt: null,
    OR: [{ lastDigestAt: null }, { lastDigestAt: { lt: weekStart } }],
  };
  summary.due = await prisma.newsletterSubscriber.count({ where: dueWhere });
  if (summary.due === 0) return summary;

  // Welcome / day-3 emails and campaigns sent today share the provider's daily limit.
  const startOfDay = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
  const lifecycleToday = await prisma.emailLog.count({ where: { kind: { in: ["WELCOME", "DAY3", "CAMPAIGN"] }, status: "SENT", createdAt: { gte: startOfDay } } });
  const subscribers = await prisma.newsletterSubscriber.findMany({
    where: dueWhere,
    orderBy: [{ lastDigestAt: "asc" }, { createdAt: "asc" }],
    take: Math.max(0, DAILY_LIMIT - lifecycleToday),
  });

  const byLocale = new Map<string, Candidate[]>();
  const candidatesFor = async (locale: string) => {
    if (!byLocale.has(locale)) byLocale.set(locale, await candidates(locale, now));
    return byLocale.get(locale)!;
  };

  if (mode === "dry-run") {
    summary.wouldSend = 0;
    summary.noMatch = 0;
    for (const sub of subscribers) {
      const matched = select(await candidatesFor(sub.locale || "en"), prefsFromRow(sub));
      if (matched.length > 0) summary.wouldSend++;
      else summary.noMatch++;
    }
    summary.note = "dry-run: nothing sent";
    return summary;
  }

  for (const sub of subscribers) {
    const locale = sub.locale || "en";
    const all = await candidatesFor(locale);
    if (all.length === 0) {
      summary.note = "no new roles this week for " + locale;
      continue;
    }
    const prefs = prefsFromRow(sub);
    const jobs = select(all, prefs);
    if (jobs.length === 0) {
      // Nothing fits this alert: skip the week (lastDigestAt marks "handled", so narrow alerts never block the queue).
      await prisma.newsletterSubscriber.update({ where: { id: sub.id }, data: { lastDigestAt: now } });
      continue;
    }
    const token = sub.token ?? randomUUID().replace(/-/g, "");
    if (!sub.token) await prisma.newsletterSubscriber.update({ where: { id: sub.id }, data: { token } });
    const unsub = unsubscribeUrl(locale, token);
    const mail = renderDigest({
      locale,
      jobs,
      unsubscribeUrl: unsub,
      manageUrl: manageUrl(locale, token),
      alertSummary: hasPrefs(prefs) ? alertSummary(prefs, locale) : undefined,
      byReach: !prefs.country,
      askPrefs: !hasPrefs(prefs),
      story: storyFor(edition, locale),
      edition: weekStart,
    });
    try {
      const { messageId } = await sendNewsletterMail({ to: sub.email, subject: mail.subject, html: mail.html, text: mail.text, unsubscribe: unsub, edition });
      // The email is out. Mark the subscriber first (this is what prevents a repeat), then write the log without letting a
      // bookkeeping error turn a delivered digest into a "failed" one.
      await prisma.newsletterSubscriber.update({ where: { id: sub.id }, data: { lastDigestAt: now } });
      await prisma.emailLog
        .create({
          data: { to: sub.email, kind: "NEWSLETTER", locale, subject: mail.subject, applicationIds: JSON.stringify({ messageId, edition, jobs: jobs.length }), status: "SENT" },
        })
        .catch((err) => console.error("newsletter: could not write the email log:", err));
      summary.sent++;
    } catch (err) {
      summary.failed++;
      const e = err as Error & { status?: number };
      console.error("newsletter: send failed for a subscriber:", e.message);
      await prisma.emailLog
        .create({
          data: { to: sub.email, kind: "NEWSLETTER", locale, subject: mail.subject, applicationIds: JSON.stringify({ edition }), status: "FAILED", error: String(e.message).slice(0, 500) },
        })
        .catch((err2) => console.error("newsletter: could not write the email log:", err2));
      if (e.status === 401 || e.status === 403 || e.status === 429) {
        summary.note = `stopped: ${e.message}`;
        break;
      }
    }
    await new Promise((r) => setTimeout(r, 250)); // gentle pace
  }
  return summary;
}

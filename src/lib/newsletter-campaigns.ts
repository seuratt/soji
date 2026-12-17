import { randomUUID } from "node:crypto";
import type { Newsletter } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { absoluteUrl } from "@/lib/site";
import { DAILY_LIMIT, getNewsletterMode, manageUrl, sendNewsletterMail, unsubscribeUrl } from "@/lib/newsletter";
import { cachedBrevoEvents } from "@/lib/newsletter-stats";
import { appSegmentEmails, parseAppSegment } from "@/lib/app-segments";
import {
  aggregateCampaignEvents,
  contentLocale,
  hasCampaignTag,
  htmlToText,
  inAudience,
  parseAudience,
  pickContent,
  renderCampaignHtml,
  type CampaignLocale,
} from "@/lib/newsletter-campaign-render";

/**
 * Manual newsletter campaigns: audience, test sends, the send queue and per-campaign stats.
 * Spec: docs/ESPECIFICACAO_CAMPANHAS_NEWSLETTER_2026-11-13.md
 *
 * Sending runs in the 10-minute cron after the welcome/day-3 emails and the weekly digest, so those always come first in the
 * shared provider limit (DAILY_LIMIT per UTC day). Nothing is sent on Tuesdays (digest day). NEWSLETTER_MODE applies here too.
 */

const PER_RUN = 60;
const PACE_MS = 250;

/** Public URL the one-click List-Unsubscribe header POSTs to; `c` attributes the unsubscribe to this campaign. */
function oneClickUrl(token: string, campaignId: string) {
  return absoluteUrl(`/api/newsletter/unsubscribe?t=${encodeURIComponent(token)}&c=${encodeURIComponent(campaignId)}`);
}

function links(locale: string, token: string, campaignId: string) {
  return {
    unsubscribeUrl: `${unsubscribeUrl(locale, token)}?c=${encodeURIComponent(campaignId)}`,
    preferencesUrl: manageUrl(locale, token),
  };
}

/** Active subscribers in the campaign audience (joined before `before` when given). */
export async function audienceSubscribers(c: Pick<Newsletter, "audience" | "promotional">, before?: Date | null) {
  const audience = parseAudience(c.audience);
  const subs = await prisma.newsletterSubscriber.findMany({
    where: { unsubscribedAt: null, ...(before ? { createdAt: { lte: before } } : {}) },
    select: { id: true, email: true, locale: true, token: true, country: true, fields: true, marketingConsentAt: true },
    orderBy: { createdAt: "asc" },
  });
  const segment = parseAppSegment(audience.appSegment);
  // APP-142: an App segment narrows the audience, evaluated now (consent, unsubscribes and erasures are current).
  const inSegment = segment ? await appSegmentEmails(segment) : null;
  return subs.filter((s) => inAudience(s, audience, c.promotional) && (!inSegment || inSegment.has(s.email.trim().toLowerCase())));
}

/** Recipients by subscriber locale and by the version they would get. */
export async function audienceCount(c: Pick<Newsletter, "audience" | "promotional">) {
  const subs = await audienceSubscribers(c);
  const bySubscriberLocale: Record<string, number> = {};
  const byVersion: Record<CampaignLocale, number> = { en: 0, pt: 0, es: 0 };
  for (const s of subs) {
    const l = s.locale || "en";
    bySubscriberLocale[l] = (bySubscriberLocale[l] ?? 0) + 1;
    byVersion[contentLocale(l)]++;
  }
  const withConsent = await prisma.newsletterSubscriber.count({ where: { unsubscribedAt: null, marketingConsentAt: { not: null } } });
  return { total: subs.length, bySubscriberLocale, byVersion, withConsent };
}

/** Test send of one version to one address. Placeholders point to harmless test links; no state is touched. */
export async function sendCampaignTest(c: Newsletter, to: string, locale: CampaignLocale) {
  const content = pickContent(c, locale);
  const l = links(content.locale, "test", c.id);
  const html = renderCampaignHtml(content.html, { locale: content.locale, ...l, utmCampaign: c.utmCampaign });
  await sendNewsletterMail({ to, subject: `[TEST ${content.locale.toUpperCase()}] ${content.subject}`, html, text: htmlToText(html), unsubscribe: l.unsubscribeUrl, tags: ["campaign-test"] });
  return content.locale;
}

export type CampaignRunSummary = { mode: string; sent: number; failed: number; finished: string[]; note?: string; synced?: number };

const startOfUtcDay = (now: Date) => new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));

async function sentToday(now: Date) {
  return prisma.emailLog.count({ where: { kind: { in: ["NEWSLETTER", "WELCOME", "DAY3", "CAMPAIGN"] }, status: "SENT", createdAt: { gte: startOfUtcDay(now) } } });
}

/** Sends the next batch of every started campaign, within what is left of today's limit. Safe to run often. */
export async function runCampaigns(now = new Date()): Promise<CampaignRunSummary> {
  const mode = getNewsletterMode();
  const summary: CampaignRunSummary = { mode, sent: 0, failed: 0, finished: [] };
  summary.synced = await syncRecentCampaignStats(now).catch((err) => {
    console.error("campaign stats sync failed:", err);
    return 0;
  });
  if (mode === "off") return summary;
  const queue = await prisma.newsletter.findMany({ where: { startedAt: { not: null }, sentAt: null, pausedAt: null }, orderBy: { startedAt: "asc" } });
  if (queue.length === 0) return summary;
  if (now.getUTCDay() === 2) {
    summary.note = "Tuesday: the weekly digest goes first, campaigns wait until tomorrow";
    return summary;
  }
  let budget = Math.min(PER_RUN, Math.max(0, DAILY_LIMIT - (await sentToday(now))));
  if (budget === 0) {
    summary.note = "daily limit reached";
    return summary;
  }

  for (const c of queue) {
    const already = new Set((await prisma.newsletterSend.findMany({ where: { newsletterId: c.id }, select: { subscriberId: true } })).map((s) => s.subscriberId));
    const pending = (await audienceSubscribers(c, c.startedAt)).filter((s) => !already.has(s.id));
    if (pending.length === 0) {
      await prisma.newsletter.update({ where: { id: c.id }, data: { sentAt: now, status: "SENT" } });
      summary.finished.push(c.id);
      continue;
    }
    if (budget === 0) break;
    if (mode === "dry-run") {
      summary.note = `dry-run: ${pending.length} would be sent for ${c.id}`;
      continue;
    }
    let stop = false;
    for (const sub of pending.slice(0, budget)) {
      // Claim first: the unique (campaign, subscriber) row means a second run can never send this person the campaign again.
      const locale = contentLocale(sub.locale);
      const content = pickContent(c, locale);
      let sendId: string;
      try {
        sendId = (await prisma.newsletterSend.create({ data: { newsletterId: c.id, subscriberId: sub.id, email: sub.email, locale: content.locale, status: "PENDING" } })).id;
      } catch {
        continue; // claimed by another run
      }
      budget--;
      const token = sub.token ?? randomUUID().replace(/-/g, "");
      if (!sub.token) await prisma.newsletterSubscriber.update({ where: { id: sub.id }, data: { token } });
      const l = links(sub.locale || "en", token, c.id);
      const html = renderCampaignHtml(content.html, { locale: content.locale, ...l, utmCampaign: c.utmCampaign });
      try {
        const { messageId } = await sendNewsletterMail({
          to: sub.email,
          subject: content.subject,
          html,
          text: htmlToText(html),
          unsubscribe: oneClickUrl(token, c.id),
          tags: ["campaign", `campaign-${c.id}`],
        });
        await prisma.newsletterSend.update({ where: { id: sendId }, data: { status: "SENT", messageId: messageId?.slice(0, 191) ?? null } });
        await prisma.emailLog
          .create({ data: { to: sub.email, kind: "CAMPAIGN", locale: content.locale, subject: content.subject, applicationIds: JSON.stringify({ campaign: c.id, messageId }), status: "SENT" } })
          .catch((err) => console.error("campaign: could not write the email log:", err));
        summary.sent++;
      } catch (err) {
        const e = err as Error & { status?: number };
        summary.failed++;
        await prisma.newsletterSend.update({ where: { id: sendId }, data: { status: "FAILED", error: String(e.message).slice(0, 500) } }).catch(() => undefined);
        await prisma.emailLog
          .create({ data: { to: sub.email, kind: "CAMPAIGN", locale: content.locale, subject: content.subject, applicationIds: JSON.stringify({ campaign: c.id }), status: "FAILED", error: String(e.message).slice(0, 500) } })
          .catch(() => undefined);
        if (e.status === 401 || e.status === 403 || e.status === 429) {
          summary.note = `stopped: ${e.message}`;
          stop = true;
          break;
        }
      }
      await new Promise((r) => setTimeout(r, PACE_MS));
    }
    if (stop || budget === 0) break;
  }
  return summary;
}

/** Retry the failed sends of a campaign: their rows are removed, so the next run sends to those people again. */
export async function retryFailed(campaignId: string) {
  const { count } = await prisma.newsletterSend.deleteMany({ where: { newsletterId: campaignId, status: "FAILED" } });
  if (count > 0) await prisma.newsletter.update({ where: { id: campaignId }, data: { sentAt: null, status: "READY" } });
  return count;
}

/**
 * Pulls this campaign's Brevo events (last 90 days) into NewsletterSend rows and the link table, so the numbers stay in the
 * admin after Brevo's 90-day window closes. Engagement fields only grow; nothing is cleared.
 */
export async function syncCampaignStats(campaignId: string, now = new Date()) {
  const events = (await cachedBrevoEvents(90)).filter((e) => hasCampaignTag(e, campaignId));
  const { recipients, links: linkStats } = aggregateCampaignEvents(events);
  const sends = await prisma.newsletterSend.findMany({ where: { newsletterId: campaignId }, select: { id: true, email: true } });
  for (const s of sends) {
    const r = recipients.get(s.email.toLowerCase());
    if (!r) continue;
    const d = (x: string | null) => (x ? new Date(x) : null);
    await prisma.newsletterSend.update({
      where: { id: s.id },
      data: {
        deliveredAt: d(r.deliveredAt) ?? undefined,
        openedAt: d(r.openedAt) ?? undefined,
        opens: r.opens,
        proxyLoads: r.proxyLoads,
        clickedAt: d(r.clickedAt) ?? undefined,
        clicks: r.clicks,
        bounce: r.bounce ?? undefined,
        spamAt: d(r.spamAt) ?? undefined,
      },
    });
  }
  if (events.length > 0 || sends.length > 0) {
    await prisma.newsletter.update({ where: { id: campaignId }, data: { statsSyncedAt: now, ...(events.length > 0 ? { linkStats: linkStats.slice(0, 50) } : {}) } });
  }
  return { events: events.length, recipients: recipients.size };
}

/** Hourly refresh of campaigns started in the last 30 days (at most 2 per run). */
async function syncRecentCampaignStats(now: Date) {
  if (!process.env.BREVO_API_KEY) return 0;
  const due = await prisma.newsletter.findMany({
    where: {
      startedAt: { gte: new Date(now.getTime() - 30 * 86_400_000) },
      OR: [{ statsSyncedAt: null }, { statsSyncedAt: { lt: new Date(now.getTime() - 3_600_000) } }],
    },
    orderBy: { statsSyncedAt: "asc" },
    take: 2,
    select: { id: true },
  });
  let failed: unknown = null;
  for (const c of due) {
    try {
      await syncCampaignStats(c.id, now);
    } catch (err) {
      // 2026-12-17: a Brevo 429 left statsSyncedAt unchanged, so every 10-minute run asked again and hit the limit again.
      // A failed campaign now waits the normal hour too; the next campaign is not tried in this run.
      await prisma.newsletter.update({ where: { id: c.id }, data: { statsSyncedAt: now } }).catch(() => undefined);
      failed = err;
      break;
    }
  }
  if (failed) throw failed;
  return due.length;
}

/** Marks the campaign send behind an unsubscribe (`c` in the link). */
export async function attributeUnsubscribe(token: string, campaignId: string | null | undefined) {
  if (!campaignId || !/^[a-z0-9]{8,40}$/i.test(campaignId)) return;
  const sub = await prisma.newsletterSubscriber.findUnique({ where: { token }, select: { id: true } });
  if (!sub) return;
  await prisma.newsletterSend.updateMany({ where: { newsletterId: campaignId, subscriberId: sub.id, unsubscribedAt: null }, data: { unsubscribedAt: new Date() } });
}

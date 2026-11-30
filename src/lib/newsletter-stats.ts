import { unstable_cache } from "next/cache";
import { prisma } from "@/lib/prisma";
import { currentWeekStart, editionKey } from "@/lib/newsletter";

/** One event from Brevo's transactional "events" report (only the fields we use). */
export type BrevoEvent = {
  date: string;
  email: string;
  event: string;
  messageId?: string;
  subject?: string;
  tag?: string | string[];
  link?: string;
  reason?: string;
};

export type RecipientStat = {
  email: string;
  locale: string | null;
  sentAt: string | null;
  subject: string | null;
  delivered: boolean;
  opens: number;
  proxyLoads: number;
  firstOpenAt: string | null;
  lastOpenAt: string | null;
  clicks: { url: string; count: number }[];
  clickCount: number;
  bounce: string | null;
  spam: boolean;
  unsubscribedAt: string | null;
};

export type LinkStat = { url: string; clicks: number; people: number };

export type EditionStats = {
  key: string; // "2026-10-20": the Tuesday that starts the digest week
  start: string;
  sent: number;
  delivered: number;
  openedPeople: number;
  opens: number;
  proxyLoadedPeople: number;
  clickedPeople: number;
  clicks: number;
  hardBounces: number;
  softBounces: number;
  blocked: number;
  spam: number;
  unsubscribedAfter: number;
  /** Failures recorded by our own sender (Brevo refused the request or it timed out). */
  sendFailures: { email: string; error: string; at: string }[];
  firstSentAt: string | null;
  lastSentAt: string | null;
  links: LinkStat[];
  recipients: RecipientStat[];
  /** "ok" when every send is accounted for and nothing failed; "attention" otherwise. */
  health: "ok" | "attention";
  notes: string[];
};

export type UnsubscribedRow = {
  email: string;
  locale: string;
  subscribedAt: string;
  unsubscribedAt: string;
  daysSubscribed: number;
  lastEdition: string | null;
  lastDigestSentAt: string | null;
  openedLast: boolean | null;
  clickedLast: boolean | null;
};

export type NewsletterAnalytics = {
  editions: EditionStats[];
  unsubscribed: UnsubscribedRow[];
  totals: { subscribers: number; active: number; unsubscribed: number; unsubscribeRate: number };
  error: string | null;
};

const DIGEST_TAG = "weekly-digest";
const PAGE = 1000;

function hasTag(e: BrevoEvent) {
  const t = e.tag;
  if (!t) return false;
  return (Array.isArray(t) ? t.join(",") : String(t)).includes(DIGEST_TAG);
}

async function fetchBrevoEvents(days: number): Promise<BrevoEvent[]> {
  const key = process.env.BREVO_API_KEY;
  if (!key) throw new Error("BREVO_API_KEY is not set on this server.");
  const all: BrevoEvent[] = [];
  for (let offset = 0; offset < 20_000; offset += PAGE) {
    const url = `https://api.brevo.com/v3/smtp/statistics/events?days=${days}&limit=${PAGE}&offset=${offset}&sort=asc`;
    const res = await fetch(url, { headers: { "api-key": key, accept: "application/json" }, signal: AbortSignal.timeout(25_000) });
    if (!res.ok) throw new Error(`Brevo ${res.status}: ${(await res.text().catch(() => "")).slice(0, 160)}`);
    const data = (await res.json()) as { events?: BrevoEvent[] };
    const batch = data.events ?? [];
    all.push(...batch);
    if (batch.length < PAGE) break;
  }
  return all;
}

/**
 * Every transactional event of the last `days` days (digest, lifecycle and campaigns), cached for 5 minutes so reloading
 * the admin pages does not hammer the Brevo API. Callers filter by tag.
 */
export const cachedBrevoEvents = unstable_cache(async (days: number) => fetchBrevoEvents(days), ["brevo-events-all"], { revalidate: 300 });

type Sub = { email: string; locale: string; createdAt: Date; unsubscribedAt: Date | null };
type Log = { to: string; status: string; error: string | null; createdAt: Date };

/** Pure aggregation (no I/O) so it can be tested with sample events. */
export function buildAnalytics(events: BrevoEvent[], subs: Sub[], logs: Log[]): Omit<NewsletterAnalytics, "error"> {
  const localeOf = new Map(subs.map((s) => [s.email.toLowerCase(), s.locale]));
  const unsubOf = new Map(subs.filter((s) => s.unsubscribedAt).map((s) => [s.email.toLowerCase(), s.unsubscribedAt as Date]));

  // A message belongs to the edition of its "requests" (sent) event; later opens and clicks follow it.
  const editionOfMessage = new Map<string, string>();
  for (const e of events) {
    if (e.event === "requests" && e.messageId) editionOfMessage.set(e.messageId, editionKey(currentWeekStart(new Date(e.date))));
  }
  const editionFor = (e: BrevoEvent) => (e.messageId && editionOfMessage.get(e.messageId)) || editionKey(currentWeekStart(new Date(e.date)));

  const byEdition = new Map<string, BrevoEvent[]>();
  for (const e of events) {
    const k = editionFor(e);
    (byEdition.get(k) ?? byEdition.set(k, []).get(k)!).push(e);
  }

  const editions: EditionStats[] = [];
  for (const [key, evs] of [...byEdition.entries()].sort((a, b) => b[0].localeCompare(a[0]))) {
    const per = new Map<string, RecipientStat & { _links: Map<string, number> }>();
    const row = (email: string) => {
      const id = email.toLowerCase();
      let r = per.get(id);
      if (!r) {
        r = {
          email: id, locale: localeOf.get(id) ?? null, sentAt: null, subject: null, delivered: false, opens: 0, proxyLoads: 0,
          firstOpenAt: null, lastOpenAt: null, clicks: [], clickCount: 0, bounce: null, spam: false,
          unsubscribedAt: unsubOf.get(id)?.toISOString() ?? null, _links: new Map(),
        };
        per.set(id, r);
      }
      return r;
    };
    let hard = 0, soft = 0, blocked = 0, spam = 0;
    for (const e of evs) {
      const r = row(e.email);
      switch (e.event) {
        case "requests": r.sentAt = e.date; r.subject = e.subject ?? r.subject; break;
        case "delivered": r.delivered = true; break;
        case "opened":
          r.opens++;
          if (!r.firstOpenAt || e.date < r.firstOpenAt) r.firstOpenAt = e.date;
          if (!r.lastOpenAt || e.date > r.lastOpenAt) r.lastOpenAt = e.date;
          break;
        case "loadedByProxy": r.proxyLoads++; break;
        case "clicks": r.clickCount++; if (e.link) r._links.set(e.link, (r._links.get(e.link) ?? 0) + 1); break;
        case "hardBounces": r.bounce = `Hard bounce${e.reason ? `: ${e.reason}` : ""}`; hard++; break;
        case "softBounces": r.bounce = r.bounce ?? `Soft bounce${e.reason ? `: ${e.reason}` : ""}`; soft++; break;
        case "blocked": case "invalid": case "error": r.bounce = r.bounce ?? `${e.event}${e.reason ? `: ${e.reason}` : ""}`; blocked++; break;
        case "spam": r.spam = true; spam++; break;
      }
    }
    const recipients: RecipientStat[] = [...per.values()].map((r) => {
      const { _links, ...rest } = r;
      return { ...rest, clicks: [..._links.entries()].map(([url, count]) => ({ url, count })).sort((a, b) => b.count - a.count) };
    });
    // Only people who were actually sent this edition count as recipients.
    const sentRecipients = recipients.filter((r) => r.sentAt);
    const linkMap = new Map<string, { clicks: number; people: Set<string> }>();
    for (const r of sentRecipients) for (const c of r.clicks) {
      const l = linkMap.get(c.url) ?? { clicks: 0, people: new Set<string>() };
      l.clicks += c.count; l.people.add(r.email); linkMap.set(c.url, l);
    }
    const sentTimes = sentRecipients.map((r) => r.sentAt as string).sort();
    const start = new Date(`${key}T10:00:00Z`);
    const end = new Date(start.getTime() + 7 * 86_400_000);
    const sendFailures = logs
      .filter((l) => l.status.toUpperCase() === "FAILED" && l.createdAt >= start && l.createdAt < end)
      .map((l) => ({ email: l.to, error: l.error ?? "", at: l.createdAt.toISOString() }));
    const unsubscribedAfter = sentRecipients.filter((r) => {
      const u = unsubOf.get(r.email);
      return u && u >= new Date(r.sentAt as string) && u < end;
    }).length;

    const delivered = sentRecipients.filter((r) => r.delivered).length;
    const notes: string[] = [];
    const undelivered = sentRecipients.filter((r) => !r.delivered && !r.bounce).length;
    if (undelivered > 0) notes.push(`${undelivered} sent email${undelivered === 1 ? "" : "s"} with no delivery event yet (can take a few minutes).`);
    if (hard + soft + blocked > 0) notes.push(`${hard} hard bounce(s), ${soft} soft bounce(s), ${blocked} blocked or invalid.`);
    if (spam > 0) notes.push(`${spam} spam complaint(s).`);
    if (sendFailures.length > 0) notes.push(`${sendFailures.length} send attempt(s) failed on our side: ${sendFailures[0].error || "see the Emails log"}.`);

    editions.push({
      key, start: start.toISOString(),
      sent: sentRecipients.length, delivered,
      openedPeople: sentRecipients.filter((r) => r.opens > 0).length,
      opens: sentRecipients.reduce((n, r) => n + r.opens, 0),
      proxyLoadedPeople: sentRecipients.filter((r) => r.proxyLoads > 0).length,
      clickedPeople: sentRecipients.filter((r) => r.clickCount > 0).length,
      clicks: sentRecipients.reduce((n, r) => n + r.clickCount, 0),
      hardBounces: hard, softBounces: soft, blocked, spam, unsubscribedAfter, sendFailures,
      firstSentAt: sentTimes[0] ?? null, lastSentAt: sentTimes[sentTimes.length - 1] ?? null,
      links: [...linkMap.entries()].map(([url, l]) => ({ url, clicks: l.clicks, people: l.people.size })).sort((a, b) => b.clicks - a.clicks),
      recipients: sentRecipients.sort((a, b) => (b.sentAt ?? "").localeCompare(a.sentAt ?? "")),
      // A bad address (bounce) is not a failed send: it is listed in the notes but does not flag the edition.
      health: sendFailures.length === 0 && spam === 0 && undelivered === 0 ? "ok" : "attention",
      notes,
    });
  }

  // Unsubscribed people: what they last received and whether they engaged with it.
  const lastByEmail = new Map<string, { edition: string; sentAt: string; opened: boolean; clicked: boolean }>();
  for (const ed of editions) for (const r of ed.recipients) {
    const prev = lastByEmail.get(r.email);
    const u = unsubOf.get(r.email);
    if (u && r.sentAt && new Date(r.sentAt) > u) continue; // sent after they left (should not happen)
    if (!prev || (r.sentAt as string) > prev.sentAt) lastByEmail.set(r.email, { edition: ed.key, sentAt: r.sentAt as string, opened: r.opens > 0, clicked: r.clickCount > 0 });
  }
  const unsubscribed: UnsubscribedRow[] = subs
    .filter((s) => s.unsubscribedAt)
    .sort((a, b) => (b.unsubscribedAt as Date).getTime() - (a.unsubscribedAt as Date).getTime())
    .map((s) => {
      const last = lastByEmail.get(s.email.toLowerCase());
      return {
        email: s.email, locale: s.locale, subscribedAt: s.createdAt.toISOString(), unsubscribedAt: (s.unsubscribedAt as Date).toISOString(),
        daysSubscribed: Math.max(0, Math.round(((s.unsubscribedAt as Date).getTime() - s.createdAt.getTime()) / 86_400_000)),
        lastEdition: last?.edition ?? null, lastDigestSentAt: last?.sentAt ?? null, openedLast: last ? last.opened : null, clickedLast: last ? last.clicked : null,
      };
    });
  const active = subs.filter((s) => !s.unsubscribedAt).length;
  return {
    editions, unsubscribed,
    totals: { subscribers: subs.length, active, unsubscribed: subs.length - active, unsubscribeRate: subs.length ? (subs.length - active) / subs.length : 0 },
  };
}

export async function getNewsletterAnalytics(days = 90): Promise<NewsletterAnalytics> {
  const [subs, logs] = await Promise.all([
    prisma.newsletterSubscriber.findMany({ select: { email: true, locale: true, createdAt: true, unsubscribedAt: true } }),
    prisma.emailLog.findMany({ where: { kind: { in: ["newsletter", "NEWSLETTER"] }, status: { in: ["failed", "FAILED"] } }, select: { to: true, status: true, error: true, createdAt: true }, orderBy: { createdAt: "desc" }, take: 500 }),
  ]);
  try {
    const events = (await cachedBrevoEvents(days)).filter(hasTag);
    return { ...buildAnalytics(events, subs, logs), error: null };
  } catch (err) {
    // Still show who unsubscribed even when Brevo cannot be reached.
    return { ...buildAnalytics([], subs, logs), error: err instanceof Error ? err.message : String(err) };
  }
}

export type SourceRow = { source: string; d7: number; d28: number; total: number };

/** Subscribers by sign-up source (the part before ":"), newest sources first. Null source = before tracking existed. */
export function summarizeSources(subs: { signupSource: string | null; createdAt: Date }[], now = new Date()): SourceRow[] {
  const DAY = 86_400_000;
  const rows = new Map<string, SourceRow>();
  for (const s of subs) {
    const source = s.signupSource ? s.signupSource.split(":")[0] : "before tracking";
    const r = rows.get(source) ?? { source, d7: 0, d28: 0, total: 0 };
    const age = now.getTime() - s.createdAt.getTime();
    if (age <= 7 * DAY) r.d7++;
    if (age <= 28 * DAY) r.d28++;
    r.total++;
    rows.set(source, r);
  }
  return [...rows.values()].sort((a, b) => b.d28 - a.d28 || b.total - a.total);
}

export type SiteReach = {
  days: number;
  activeSubscribers: number;
  /** Page views of visits that landed from an e-mail link (utm_medium=email), own counter. */
  emailViews: number;
  viewsPerSubscriber: number | null;
  /** Landings from newsletter links per edition (week starting Tuesday) and utm_content, newest edition first. */
  byEdition: { edition: string; total: number; byContent: { content: string; campaign: string; count: number }[] }[];
  /** Active subscribers with each kind of preference. */
  prefs: { any: number; fields: number; country: number; minPay: number };
};

type HitRow = { day: Date | string; path: string; source: string; n: bigint | number };

/** The digest edition a calendar day belongs to (the Tuesday that starts its week; Tuesdays before 10:00 UTC count as the new one). */
export function editionOfDay(day: Date | string) {
  const d = typeof day === "string" ? day.slice(0, 10) : day.toISOString().slice(0, 10);
  return editionKey(currentWeekStart(new Date(`${d}T23:59:59Z`)));
}

/** Pure part of the newsletter reach panel (T6), from own-counter rows. */
export function buildSiteReach(rows: HitRow[], activeSubscribers: number, prefs: SiteReach["prefs"], days: number): SiteReach {
  let emailViews = 0;
  const editions = new Map<string, Map<string, { content: string; campaign: string; count: number }>>();
  for (const r of rows) {
    const n = Number(r.n);
    if (r.path.startsWith("event/utm/newsletter/")) {
      const [campaign = "-", content = "-"] = r.path.slice("event/utm/newsletter/".length).split("/");
      const ed = editionOfDay(r.day);
      const m = editions.get(ed) ?? new Map();
      const key = `${campaign}/${content}`;
      const c = m.get(key) ?? { content, campaign, count: 0 };
      c.count += n;
      m.set(key, c);
      editions.set(ed, m);
    } else if (r.source === "email" && !r.path.startsWith("event/") && !r.path.startsWith("/feed/")) emailViews += n;
  }
  const byEdition = [...editions.entries()]
    .sort((a, b) => b[0].localeCompare(a[0]))
    .map(([edition, m]) => {
      const byContent = [...m.values()].sort((a, b) => b.count - a.count);
      return { edition, total: byContent.reduce((s, c) => s + c.count, 0), byContent };
    });
  return {
    days,
    activeSubscribers,
    emailViews,
    viewsPerSubscriber: activeSubscribers > 0 ? Math.round((emailViews / activeSubscribers) * 100) / 100 : null,
    byEdition,
    prefs,
  };
}

/** Visits per subscriber and landings per link (own counter), plus how many subscribers set preferences. */
export async function getNewsletterSiteReach(days = 30): Promise<SiteReach> {
  const since = new Date(Date.now() - (days - 1) * 86_400_000).toISOString().slice(0, 10);
  const active = { unsubscribedAt: null };
  const [rows, activeSubscribers, fields, country, minPay, any] = await Promise.all([
    prisma.$queryRawUnsafe<HitRow[]>(
      "SELECT `day`, `path`, `source`, SUM(`count`) AS n FROM `PageHit` WHERE `day` >= ? AND (`source` = 'email' OR `path` LIKE 'event/utm/newsletter/%') GROUP BY `day`, `path`, `source`",
      since,
    ),
    prisma.newsletterSubscriber.count({ where: active }),
    prisma.newsletterSubscriber.count({ where: { ...active, fields: { not: null } } }),
    prisma.newsletterSubscriber.count({ where: { ...active, country: { not: null } } }),
    prisma.newsletterSubscriber.count({ where: { ...active, minPay: { not: null } } }),
    prisma.newsletterSubscriber.count({ where: { ...active, OR: [{ fields: { not: null } }, { country: { not: null } }, { minPay: { not: null } }] } }),
  ]);
  return buildSiteReach(rows, activeSubscribers, { any, fields, country, minPay }, days);
}

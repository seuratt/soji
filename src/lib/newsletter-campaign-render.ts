/**
 * Pure helpers for manual newsletter campaigns (no I/O, unit tested).
 * Spec: docs/ESPECIFICACAO_CAMPANHAS_NEWSLETTER_2026-11-13.md
 */

export const CAMPAIGN_LOCALES = ["en", "pt", "es"] as const;
export type CampaignLocale = (typeof CAMPAIGN_LOCALES)[number];

/** appSegment (APP-142): App Accounts filter kept as saved; parsed and evaluated by src/lib/app-segments.ts at send time. */
export type Audience = { locales?: string[]; country?: string; fields?: string[]; appSegment?: Record<string, unknown> };

export type CampaignContent = {
  subject: string;
  body: string;
  subjectPt?: string | null;
  bodyPt?: string | null;
  subjectEs?: string | null;
  bodyEs?: string | null;
};

const SITE_HOST = "hiring.sojistudio.com";

/** Subscribers in PT or ES get that version; everyone else (en, fr, de, it, hi) gets English. */
export function contentLocale(subscriberLocale: string | null | undefined): CampaignLocale {
  return subscriberLocale === "pt" || subscriberLocale === "es" ? subscriberLocale : "en";
}

/** Subject and HTML for a locale. A version with an empty subject or body falls back to English as a whole. */
export function pickContent(c: CampaignContent, locale: CampaignLocale): { subject: string; html: string; locale: CampaignLocale } {
  if (locale === "pt" && c.subjectPt?.trim() && c.bodyPt?.trim()) return { subject: c.subjectPt.trim(), html: c.bodyPt, locale };
  if (locale === "es" && c.subjectEs?.trim() && c.bodyEs?.trim()) return { subject: c.subjectEs.trim(), html: c.bodyEs, locale };
  return { subject: c.subject.trim(), html: c.body, locale: "en" };
}

/** Which locales have their own version (English always counts). */
export function versions(c: CampaignContent): CampaignLocale[] {
  return CAMPAIGN_LOCALES.filter((l) => pickContent(c, l).locale === l);
}

export function parseAudience(raw: unknown): Audience {
  if (!raw || typeof raw !== "object") return {};
  const a = raw as Record<string, unknown>;
  const list = (v: unknown) => (Array.isArray(v) ? v.filter((x): x is string => typeof x === "string" && /^[a-z0-9-]{1,40}$/.test(x)) : []);
  const out: Audience = {};
  const locales = list(a.locales);
  const fields = list(a.fields);
  if (locales.length) out.locales = locales;
  if (fields.length) out.fields = fields;
  if (typeof a.country === "string" && /^[a-z0-9-]{1,40}$/.test(a.country)) out.country = a.country;
  if (a.appSegment && typeof a.appSegment === "object" && !Array.isArray(a.appSegment)) out.appSegment = a.appSegment as Record<string, unknown>;
  return out;
}

type SubLike = { locale: string | null; country: string | null; fields: string | null; marketingConsentAt?: Date | null };

/**
 * Does a subscriber belong to the audience? Field and country filters only match people who chose them in their alert
 * preferences (people with no preference are not assumed to be interested). Promotional campaigns need marketing consent.
 */
export function inAudience(sub: SubLike, audience: Audience, promotional: boolean): boolean {
  if (promotional && !sub.marketingConsentAt) return false;
  if (audience.locales?.length && !audience.locales.includes(sub.locale || "en")) return false;
  if (audience.country && sub.country !== audience.country) return false;
  if (audience.fields?.length) {
    const mine = (sub.fields ?? "").split(",").map((s) => s.trim());
    if (!audience.fields.some((f) => mine.includes(f))) return false;
  }
  return true;
}

/** "Pro launch, Nov!" -> "pro-launch-nov" (used as utm_campaign). */
export function utmSlug(s: string) {
  return s
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);
}

/** Adds utm_source/medium/campaign to links to our own site that do not carry UTM parameters yet. */
export function addUtm(html: string, campaign: string): string {
  if (!campaign) return html;
  return html.replace(/href=(["'])(https?:\/\/[^"']+)\1/gi, (m, q: string, url: string) => {
    let u: URL;
    try {
      u = new URL(url.replace(/&amp;/g, "&"));
    } catch {
      return m;
    }
    if (u.hostname !== SITE_HOST || [...u.searchParams.keys()].some((k) => k.startsWith("utm_"))) return m;
    u.searchParams.set("utm_source", "newsletter");
    u.searchParams.set("utm_medium", "email");
    u.searchParams.set("utm_campaign", campaign);
    return `href=${q}${u.toString().replace(/&/g, "&amp;")}${q}`;
  });
}

const FOOTER: Record<CampaignLocale, { why: string; prefs: string; unsub: string }> = {
  en: { why: "You get this because you subscribed to SOJI job alerts.", prefs: "Preferences", unsub: "Unsubscribe" },
  pt: { why: "Recebes isto porque subscreveste os alertas de vagas da SOJI.", prefs: "Preferências", unsub: "Cancelar subscrição" },
  es: { why: "Recibes esto porque te suscribiste a las alertas de empleo de SOJI.", prefs: "Preferencias", unsub: "Darse de baja" },
};

/**
 * Final HTML for one recipient: {{UNSUBSCRIBE_URL}} and {{PREFERENCES_URL}} replaced, UTM added, and a small footer
 * with both links appended when the pasted HTML has no unsubscribe placeholder (every email must carry one).
 */
export function renderCampaignHtml(html: string, opts: { locale: CampaignLocale; unsubscribeUrl: string; preferencesUrl: string; utmCampaign?: string | null }): string {
  const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/"/g, "&quot;");
  let out = html;
  const hasUnsub = /\{\{\s*UNSUBSCRIBE_URL\s*\}\}/.test(out);
  out = out.replace(/\{\{\s*UNSUBSCRIBE_URL\s*\}\}/g, esc(opts.unsubscribeUrl)).replace(/\{\{\s*PREFERENCES_URL\s*\}\}/g, esc(opts.preferencesUrl));
  out = addUtm(out, opts.utmCampaign ?? "");
  if (!hasUnsub) {
    const f = FOOTER[opts.locale];
    const footer = `<div style="max-width:600px;margin:24px auto 0;padding:16px;font:12px/1.5 Arial,sans-serif;color:#6b7280;text-align:center">${f.why}<br><a href="${esc(opts.preferencesUrl)}" style="color:#6b7280">${f.prefs}</a> · <a href="${esc(opts.unsubscribeUrl)}" style="color:#6b7280">${f.unsub}</a></div>`;
    out = /<\/body>/i.test(out) ? out.replace(/<\/body>/i, `${footer}</body>`) : out + footer;
  }
  return out;
}

const ENTITIES: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', "#39": "'", nbsp: " ", apos: "'" };

/** Plain-text version of an HTML email (links kept as "text (url)"). */
export function htmlToText(html: string): string {
  return html
    .replace(/<(head|style|script|title)[\s\S]*?<\/\1>/gi, "")
    .replace(/<a\b[^>]*href=(["'])(.*?)\1[^>]*>([\s\S]*?)<\/a>/gi, (_m, _q, href: string, text: string) => {
      const t = text.replace(/<[^>]+>/g, "").trim();
      const h = href.replace(/&amp;/g, "&");
      return !t || t === h ? h : `${t} (${h})`;
    })
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/(p|div|h[1-6]|li|tr|table|section)>/gi, "\n")
    .replace(/<li[^>]*>/gi, "\n- ")
    .replace(/<[^>]+>/g, "")
    .replace(/&(amp|lt|gt|quot|#39|nbsp|apos);/g, (_m, e: string) => ENTITIES[e] ?? "")
    .replace(/[ \t]+/g, " ")
    .replace(/ *\n */g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

/** Brevo transactional event (only the fields used here). */
export type CampaignEvent = { date: string; email: string; event: string; tag?: string | string[]; link?: string; reason?: string };

export type RecipientAgg = {
  deliveredAt: string | null;
  openedAt: string | null;
  opens: number;
  proxyLoads: number;
  clickedAt: string | null;
  clicks: number;
  bounce: string | null;
  spamAt: string | null;
};

export function hasCampaignTag(e: { tag?: string | string[] }, campaignId: string) {
  const want = `campaign-${campaignId}`;
  const tags = Array.isArray(e.tag) ? e.tag : typeof e.tag === "string" ? e.tag.split(",") : [];
  return tags.some((t) => t.trim() === want);
}

/** Per-recipient engagement and per-link clicks of one campaign, from its Brevo events. */
export function aggregateCampaignEvents(events: CampaignEvent[]) {
  const per = new Map<string, RecipientAgg>();
  const links = new Map<string, { clicks: number; people: Set<string> }>();
  const min = (a: string | null, b: string) => (!a || b < a ? b : a);
  for (const e of [...events].sort((a, b) => a.date.localeCompare(b.date))) {
    const email = e.email.toLowerCase();
    const r = per.get(email) ?? { deliveredAt: null, openedAt: null, opens: 0, proxyLoads: 0, clickedAt: null, clicks: 0, bounce: null, spamAt: null };
    switch (e.event) {
      case "delivered": r.deliveredAt = min(r.deliveredAt, e.date); break;
      case "opened": r.opens++; r.openedAt = min(r.openedAt, e.date); break;
      case "loadedByProxy": r.proxyLoads++; break;
      case "clicks": {
        r.clicks++;
        r.clickedAt = min(r.clickedAt, e.date);
        if (e.link) {
          const l = links.get(e.link) ?? { clicks: 0, people: new Set<string>() };
          l.clicks++;
          l.people.add(email);
          links.set(e.link, l);
        }
        break;
      }
      case "hardBounces": r.bounce = `Hard bounce${e.reason ? `: ${e.reason}` : ""}`.slice(0, 200); break;
      case "softBounces": r.bounce = r.bounce ?? `Soft bounce${e.reason ? `: ${e.reason}` : ""}`.slice(0, 200); break;
      case "blocked": case "invalid": case "error": r.bounce = r.bounce ?? `${e.event}${e.reason ? `: ${e.reason}` : ""}`.slice(0, 200); break;
      case "spam": r.spamAt = min(r.spamAt, e.date); break;
    }
    per.set(email, r);
  }
  return {
    recipients: per,
    links: [...links.entries()].map(([url, l]) => ({ url, clicks: l.clicks, people: l.people.size })).sort((a, b) => b.clicks - a.clicks),
  };
}

export type SendRow = {
  locale: string;
  status: string;
  deliveredAt: Date | null;
  openedAt: Date | null;
  proxyLoads: number;
  clickedAt: Date | null;
  clicks: number;
  bounce: string | null;
  spamAt: Date | null;
  unsubscribedAt: Date | null;
};

export type CampaignTotals = {
  sent: number;
  failed: number;
  delivered: number;
  opened: number;
  proxyOnly: number;
  clicked: number;
  clicks: number;
  bounced: number;
  spam: number;
  unsubscribed: number;
  openRate: number;
  clickRate: number;
  clickToOpen: number;
  unsubscribeRate: number;
};

/** Totals for one campaign. Rates are over sent emails minus bounces. */
export function campaignTotals(rows: SendRow[]): CampaignTotals {
  const sentRows = rows.filter((r) => r.status === "SENT");
  const sent = sentRows.length;
  const delivered = sentRows.filter((r) => r.deliveredAt).length;
  const opened = sentRows.filter((r) => r.openedAt).length;
  const clicked = sentRows.filter((r) => r.clickedAt).length;
  const unsubscribed = sentRows.filter((r) => r.unsubscribedAt).length;
  const bounced = sentRows.filter((r) => r.bounce).length;
  // Rates over emails that reached an inbox (sent minus bounces): delivery events can lag, bounces are final.
  const base = Math.max(0, sent - bounced);
  const pct = (n: number, d: number) => (d ? n / d : 0);
  return {
    sent,
    failed: rows.filter((r) => r.status === "FAILED").length,
    delivered,
    opened,
    proxyOnly: sentRows.filter((r) => !r.openedAt && r.proxyLoads > 0).length,
    clicked,
    clicks: sentRows.reduce((n, r) => n + r.clicks, 0),
    bounced,
    spam: sentRows.filter((r) => r.spamAt).length,
    unsubscribed,
    openRate: pct(opened, base),
    clickRate: pct(clicked, base),
    clickToOpen: pct(clicked, opened),
    unsubscribeRate: pct(unsubscribed, base),
  };
}

/** Admin label of a campaign's sending state. */
export function campaignState(c: { startedAt: Date | string | null; pausedAt: Date | string | null; sentAt: Date | string | null }) {
  if (c.sentAt) return { key: "SENT", label: "Sent", tone: "success" as const };
  if (c.startedAt && c.pausedAt) return { key: "PAUSED", label: "Paused", tone: "warning" as const };
  if (c.startedAt) return { key: "SENDING", label: "Sending", tone: "info" as const };
  return { key: "DRAFT", label: "Draft", tone: "neutral" as const };
}

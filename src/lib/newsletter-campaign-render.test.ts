import { describe, expect, it } from "vitest";
import {
  addUtm,
  aggregateCampaignEvents,
  campaignState,
  campaignTotals,
  contentLocale,
  hasCampaignTag,
  htmlToText,
  inAudience,
  parseAudience,
  pickContent,
  renderCampaignHtml,
  utmSlug,
  versions,
  type SendRow,
} from "./newsletter-campaign-render";

const c = { subject: "Hello", body: "<p>EN</p>", subjectPt: "Olá", bodyPt: "<p>PT</p>", subjectEs: "", bodyEs: "<p>ES</p>" };

describe("campaign content", () => {
  it("maps subscriber locales to the three versions", () => {
    expect(["en", "pt", "es", "fr", "de", "it", "hi", ""].map(contentLocale)).toEqual(["en", "pt", "es", "en", "en", "en", "en", "en"]);
  });
  it("falls back to English when a version is incomplete", () => {
    expect(pickContent(c, "pt")).toEqual({ subject: "Olá", html: "<p>PT</p>", locale: "pt" });
    expect(pickContent(c, "es")).toEqual({ subject: "Hello", html: "<p>EN</p>", locale: "en" });
    expect(versions(c)).toEqual(["en", "pt"]);
  });
});

describe("audience", () => {
  const sub = { locale: "pt", country: "portugal", fields: "data-annotation,coding", marketingConsentAt: null as Date | null };
  it("parses only valid values", () => {
    expect(parseAudience({ locales: ["pt", "<x>"], country: "portugal", fields: [1, "coding"] })).toEqual({ locales: ["pt"], country: "portugal", fields: ["coding"] });
    expect(parseAudience(null)).toEqual({});
  });
  it("needs consent for promotional campaigns", () => {
    expect(inAudience(sub, {}, true)).toBe(false);
    expect(inAudience({ ...sub, marketingConsentAt: new Date() }, {}, true)).toBe(true);
    expect(inAudience(sub, {}, false)).toBe(true);
  });
  it("filters by language, country and explicit field choice", () => {
    expect(inAudience(sub, { locales: ["en"] }, false)).toBe(false);
    expect(inAudience(sub, { country: "spain" }, false)).toBe(false);
    expect(inAudience(sub, { fields: ["coding"] }, false)).toBe(true);
    expect(inAudience(sub, { fields: ["data"] }, false)).toBe(false); // no prefix match
    expect(inAudience({ ...sub, fields: null }, { fields: ["coding"] }, false)).toBe(false);
    expect(inAudience({ ...sub, locale: null }, { locales: ["en"] }, false)).toBe(true);
  });
});

describe("rendering", () => {
  it("adds UTM only to our own links without UTM", () => {
    const html = '<a href="https://hiring.sojistudio.com/pt/pro?x=1&amp;y=2">a</a><a href="https://hiring.sojistudio.com/?utm_source=x">b</a><a href="https://example.com/">c</a>';
    const out = addUtm(html, "pro-launch");
    expect(out).toContain("https://hiring.sojistudio.com/pt/pro?x=1&amp;y=2&amp;utm_source=newsletter&amp;utm_medium=email&amp;utm_campaign=pro-launch");
    expect(out).toContain('href="https://hiring.sojistudio.com/?utm_source=x"');
    expect(out).toContain('href="https://example.com/"');
  });
  it("replaces placeholders and does not add a footer when the unsubscribe link is there", () => {
    const out = renderCampaignHtml('<a href="{{UNSUBSCRIBE_URL}}">u</a> <a href="{{ PREFERENCES_URL }}">p</a>', { locale: "en", unsubscribeUrl: "https://x/u?c=1&t=2", preferencesUrl: "https://x/p" });
    expect(out).toBe('<a href="https://x/u?c=1&amp;t=2">u</a> <a href="https://x/p">p</a>');
  });
  it("adds a localized footer before </body> when there is no unsubscribe placeholder", () => {
    const out = renderCampaignHtml("<html><body><p>Hi</p></body></html>", { locale: "pt", unsubscribeUrl: "https://x/u", preferencesUrl: "https://x/p" });
    expect(out).toMatch(/Cancelar subscrição<\/a><\/div><\/body>/);
  });
  it("builds a readable text version", () => {
    const text = htmlToText('<html><head><style>p{}</style></head><body><h1>Title</h1><p>Hi &amp; welcome<br>line</p><a href="https://x.com/a?b=1&amp;c=2">Open</a><ul><li>One</li></ul></body></html>');
    expect(text).toBe("Title\nHi & welcome\nline\nOpen (https://x.com/a?b=1&c=2)\n- One");
  });
  it("slugs utm names", () => {
    expect(utmSlug("Lançamento Pro, Nov!")).toBe("lancamento-pro-nov");
  });
});

describe("stats", () => {
  it("matches the exact campaign tag", () => {
    expect(hasCampaignTag({ tag: ["campaign", "campaign-abc"] }, "abc")).toBe(true);
    expect(hasCampaignTag({ tag: "campaign,campaign-abcd" }, "abc")).toBe(false);
    expect(hasCampaignTag({}, "abc")).toBe(false);
  });
  it("aggregates events per person and per link", () => {
    const { recipients, links } = aggregateCampaignEvents([
      { date: "2026-11-14T10:00:00Z", email: "A@x.com", event: "delivered" },
      { date: "2026-11-14T11:00:00Z", email: "a@x.com", event: "opened" },
      { date: "2026-11-14T10:30:00Z", email: "a@x.com", event: "opened" },
      { date: "2026-11-14T12:00:00Z", email: "a@x.com", event: "clicks", link: "https://l/1" },
      { date: "2026-11-14T12:05:00Z", email: "b@x.com", event: "clicks", link: "https://l/1" },
      { date: "2026-11-14T12:06:00Z", email: "b@x.com", event: "loadedByProxy" },
      { date: "2026-11-14T12:07:00Z", email: "c@x.com", event: "hardBounces", reason: "no mailbox" },
    ]);
    expect(recipients.get("a@x.com")).toMatchObject({ opens: 2, openedAt: "2026-11-14T10:30:00Z", clicks: 1, deliveredAt: "2026-11-14T10:00:00Z" });
    expect(recipients.get("b@x.com")).toMatchObject({ opens: 0, proxyLoads: 1, clicks: 1 });
    expect(recipients.get("c@x.com")?.bounce).toBe("Hard bounce: no mailbox");
    expect(links).toEqual([{ url: "https://l/1", clicks: 2, people: 2 }]);
  });
  it("computes rates over delivered emails", () => {
    const d = new Date();
    const base: SendRow = { locale: "en", status: "SENT", deliveredAt: d, openedAt: null, proxyLoads: 0, clickedAt: null, clicks: 0, bounce: null, spamAt: null, unsubscribedAt: null };
    const t = campaignTotals([
      { ...base, openedAt: d, clickedAt: d, clicks: 3 },
      { ...base, openedAt: d },
      { ...base, proxyLoads: 1, unsubscribedAt: d },
      { ...base },
      { ...base, status: "FAILED", deliveredAt: null },
    ]);
    expect(t).toMatchObject({ sent: 4, failed: 1, delivered: 4, opened: 2, proxyOnly: 1, clicked: 1, clicks: 3, unsubscribed: 1, openRate: 0.5, clickRate: 0.25, clickToOpen: 0.5 });
  });
  it("labels the sending state", () => {
    expect(campaignState({ startedAt: null, pausedAt: null, sentAt: null }).key).toBe("DRAFT");
    expect(campaignState({ startedAt: new Date(), pausedAt: new Date(), sentAt: null }).key).toBe("PAUSED");
    expect(campaignState({ startedAt: new Date(), pausedAt: null, sentAt: null }).key).toBe("SENDING");
    expect(campaignState({ startedAt: new Date(), pausedAt: null, sentAt: new Date() }).key).toBe("SENT");
  });
});

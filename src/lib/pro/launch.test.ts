import { createElement as h, type ReactElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { routing } from "@/i18n/routing";
import { PRO_COPY, proCopy } from "./copy";
import { FAQ_FOR_LIFE, FAQ_GROUPS, FAQ_JOIN_LIST, LAUNCH_COPY, appLinks, launchCopy, launchProCopy } from "./launch";

/**
 * Public launch of SOJI Pro (app_public_launch, launch plan §5.7). The /pro page is rendered with the data layer mocked, so the
 * three states can be compared: switch off, switch on with the App off (must be identical to off) and the launch itself.
 */

const state = vi.hoisted(() => ({ settings: {} as Record<string, string> }));

vi.mock("next/font/google", () => ({ Instrument_Serif: () => ({ variable: "font-pro-serif" }) }));
vi.mock("next/headers", () => ({ headers: async () => new Headers() }));
vi.mock("next/image", () => ({ default: (p: { src: string; alt: string }) => h("img", { src: p.src, alt: p.alt }) }));
vi.mock("next-intl/server", () => ({ setRequestLocale: () => {} }));
vi.mock("@/i18n/navigation", () => ({ Link: (p: { href: string; children?: unknown; className?: string }) => h("a", { href: p.href, className: p.className }, p.children as never) }));
vi.mock("@/app/actions/pro-waitlist", () => ({ joinProWaitlist: async () => ({ ok: true }) }));
vi.mock("@/lib/jobs", () => ({ getJobStats: async () => ({ activeJobs: 1234, companies: 56 }), getNewJobCount: async () => 78 }));
// Onda 2: the open roles come from the daily summary (site-numbers.ts).
vi.mock("@/lib/site-numbers", async (orig) => ({ ...(await orig<typeof import("@/lib/site-numbers")>()), getSiteNumbers: async () => ({ at: "2026-12-09T08:00:00Z", ai: 1234, tech: 9000, world: 7_000_000, total: 7_010_234, partial: false }) }));
// Group 2 open, 12 of 50 taken (the state of production after 30/11).
vi.mock("@/lib/pro/waitlist", () => ({ waitlistState: async () => ({ wave: 2, total: 50, taken: 12, left: 38, price: { month: 2400, year: 24000 } }) }));
// /pro v3 data (real roles, Worldwide snapshot, site figures): fixed here so the page renders without any database.
vi.mock("@/lib/pro/v3-data", async (orig) => ({
  ...(await orig<typeof import("@/lib/pro/v3-data")>()),
  proRoles: async () => ({ GB: { tech: [{ title: "Backend Engineer", company: "Acme", place: "Remote", mode: "remote", href: "/jobs/tech-startups/backend-engineer-acme-1" }], ai: [], support: [], data: [] } }),
  proMap: async () => ({ countries: [{ code: "US", n: 1000 }, { code: "GB", n: 500 }], regions: { WW: 10, EU: 300, NA: 200 }, modes: {} }),
}));
vi.mock("@/lib/pro/site-stats", async (orig) => ({ ...(await orig<typeof import("@/lib/pro/site-stats")>()), proSiteStats: async () => ({ companies: 150, recent: 40 }) }));
vi.mock("@/lib/app/settings", async (orig) => {
  const real = await orig<typeof import("@/lib/app/settings")>();
  return { ...real, getAppSettings: async () => real.parseAppSettings((k) => state.settings[k]) };
});

const { default: ProPage } = await import("@/app/(site)/[locale]/pro/page");
const { buildProV3 } = await import("@/components/pro/v3/build");

async function renderPro(locale: string, settings: Record<string, string>) {
  state.settings = settings;
  const el = (await ProPage({ params: Promise.resolve({ locale }), searchParams: Promise.resolve({}) })) as ReactElement;
  return renderToStaticMarkup(el);
}

const OFF = {};
const APP_ON = { app_enabled: "true" };
const LAUNCH_NO_APP = { app_public_launch: "true" };
const LAUNCH_V3 = { app_public_launch: "true", app_enabled: "true" };
/** The previous launched page, still served when AppSetting pro_landing_v3 = "off". */
const LAUNCH = { ...LAUNCH_V3, pro_landing_v3: "off" };
const LAUNCH_PAUSED = { app_public_launch: "true", app_enabled: "true", app_admissions_open: "false" };

beforeEach(() => {
  state.settings = {};
});

function paths(v: unknown, p = ""): [string, string][] {
  if (typeof v === "string") return [[p, [...v.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort().join(",")]];
  if (Array.isArray(v)) return v.flatMap((x, i) => paths(x, `${p}[${i}]`));
  if (v && typeof v === "object") return Object.entries(v).flatMap(([k, x]) => paths(x, p ? `${p}.${k}` : k));
  return [[p, typeof v]];
}

describe("launch copy", () => {
  const en = new Map(paths(LAUNCH_COPY.en));
  for (const l of routing.locales) {
    it(`${l}: exists with the same keys and placeholders as English, no empty strings`, () => {
      const got = new Map(paths(LAUNCH_COPY[l]));
      expect([...got.keys()].sort()).toEqual([...en.keys()].sort());
      for (const [k, ph] of en) expect(got.get(k), `${l} ${k}`).toBe(ph);
      for (const [k] of got) expect(String(k.split(".").reduce<unknown>((o, x) => (o as Record<string, unknown>)[x], LAUNCH_COPY[l])).trim(), `${l} ${k}`).not.toBe("");
    });
  }
  it("the replaced FAQ positions are the two waitlist questions and the dropped one is 'for life' (EN and PT reference)", () => {
    expect(PRO_COPY.en.faq.items[FAQ_FOR_LIFE].q).toBe("What does “for life” mean?");
    expect(PRO_COPY.pt.faq.items[FAQ_FOR_LIFE].q).toBe("O que quer dizer “para sempre”?");
    expect(PRO_COPY.en.faq.items[FAQ_JOIN_LIST].q).toBe("Do I pay anything to join the list?");
    expect(PRO_COPY.en.faq.items[FAQ_GROUPS].q).toBe("What happens now that group 1 is closed?");
    expect(PRO_COPY.pt.faq.items[FAQ_JOIN_LIST].q).toBe("Pago alguma coisa para entrar na lista?");
    expect(PRO_COPY.pt.faq.items[FAQ_GROUPS].q).toBe("O que acontece agora que o grupo 1 fechou?");
    for (const l of routing.locales) expect(PRO_COPY[l].faq.items.length, l).toBe(PRO_COPY.en.faq.items.length);
  });
  it("founder copy states the real rule (window.ts): same e-mail and a subscription within the 3 days after the free week", () => {
    for (const l of routing.locales) {
      const c = LAUNCH_COPY[l];
      // Onda 1 (Pedro 2026-12-08): the page keeps one short founder note; the full rule lives in the FAQ answer.
      expect(c.faqFounders.a, l).toMatch(/\b3\b/);
      expect(c.founders.length, l).toBeLessThan(160);
      expect(c.trial, l).toHaveLength(3);
      expect(c.priceTerms, l).toMatch(/14/);
    }
    expect(LAUNCH_COPY.en.founders).toBe("Saved a founder seat? Your price is in the e-mail we sent you: sign up with the same address.");
    expect(LAUNCH_COPY.pt.priceTerms).toBe("IVA incluído onde aplicável · 14 dias para pedir reembolso");
    expect(LAUNCH_COPY.pt.faqFounders.a).toContain("tens mais 3 dias para subscrever ao preço do teu grupo");
    expect(JSON.stringify(LAUNCH_COPY.en)).not.toMatch(/for life|forever|stays yours/);
    expect(LAUNCH_COPY.de.pill.startsWith("SOJI Pro ist jetzt verfügbar")).toBe(true);
  });
  it("launchProCopy swaps the price, FAQ and final texts and keeps everything else", () => {
    const base = proCopy("en", 0);
    const c = launchProCopy(base, launchCopy("en"), { month: "€29", year: "€290" });
    expect(c.pricing.lead).toContain("€29 a month or €290 a year");
    expect(c.faq.items).toHaveLength(base.faq.items.length - 1);
    expect(c.faq.items).not.toContainEqual(base.faq.items[FAQ_FOR_LIFE]);
    expect(c.faq.items).toEqual([
      ...base.faq.items.slice(0, FAQ_FOR_LIFE),
      LAUNCH_COPY.en.faqSignup,
      LAUNCH_COPY.en.faqFounders,
      ...base.faq.items.slice(FAQ_GROUPS + 1),
    ]);
    expect(c.hero).toBe(base.hero);
    expect(c.pillars).toBe(base.pillars);
    const shown = [c.pricing.titleSerif, c.pricing.lead, c.pricing.freeCta, c.pricing.proCta, c.faq.title, c.faq.titleSerif, c.faq.items, c.final.title, c.final.titleSerif];
    expect(JSON.stringify(shown)).not.toMatch(/Save my seat|seats left|join the list|launch list|at launch|for life/);
  });
  it("App links: PT and ES keep their language, other site languages go to the English App", () => {
    expect(appLinks("pt", "pro")).toEqual({ signup: "/pt/app/register?src=pro", login: "/pt/app/login" });
    expect(appLinks("es", "home").signup).toBe("/es/app/register?src=home");
    expect(appLinks("fr", "pro")).toEqual({ signup: "/app/register?src=pro", login: "/app/login" });
    expect(appLinks("en", "menu").signup).toBe("/app/register?src=menu");
  });
});

describe("/pro with app_public_launch", () => {
  it("off: the founder waitlist as in production (form, seat counter, Save my seat, pre-order offers)", async () => {
    const html = await renderPro("en", OFF);
    expect(html).toContain('name="email"');
    expect(html).toContain("Save my seat");
    expect(html).toContain('role="progressbar"');
    expect(html).toContain("Second group · 50 seats at €24/month for life");
    expect(html).toContain("https://schema.org/PreOrder");
    expect(html).not.toContain("/app/register");
  });

  it("on while the App is off: renders exactly as off (the buttons would lead to a 404)", async () => {
    expect(await renderPro("en", LAUNCH_NO_APP)).toBe(await renderPro("en", OFF));
    expect(await renderPro("pt", LAUNCH_NO_APP)).toBe(await renderPro("pt", OFF));
  });

  it("on with the App on but admissions paused: the waitlist stays, as with the App on alone", async () => {
    for (const l of ["en", "pt"]) expect(await renderPro(l, LAUNCH_PAUSED)).toBe(await renderPro(l, { ...APP_ON, app_admissions_open: "false" }));
    expect(await renderPro("en", LAUNCH_PAUSED)).toContain('name="email"');
  });

  it("'Fixed price while you stay subscribed' is a founder promise: shown off, gone under the launch's normal price", async () => {
    for (const l of routing.locales) {
      expect(await renderPro(l, OFF), l).toContain(PRO_COPY[l].pricing.fixed);
      expect(await renderPro(l, LAUNCH), l).not.toContain(PRO_COPY[l].pricing.fixed);
    }
  });

  it("launched: no page text offers remaining founder (group 2) seats", async () => {
    for (const l of routing.locales) {
      const html = await renderPro(l, LAUNCH);
      const c = PRO_COPY[l];
      for (const s of [c.pricing.badge2, c.hero.pill2, c.final.sub, c.cta.seats, c.hero.seats, c.hero.after, c.hero.after2, c.hero.group1Closed]) {
        const head = s.split("{")[0].trim();
        if (head.length > 3) expect(html, `${l}: ${s}`).not.toContain(head.replace(/'/g, "&#x27;"));
      }
      expect(html).not.toMatch(/24(,00)?\u00a0?€|€24/);
    }
  });

  it("App on but launch off: unchanged waitlist plus the existing sign-in line", async () => {
    const html = await renderPro("en", APP_ON);
    expect(html).toContain('name="email"');
    expect(html).toContain("Already have an account?");
    expect(html).not.toContain("/app/register");
  });

  for (const locale of routing.locales) {
    it(`${locale}: launched page has no waitlist element and offers sign-in / create account`, async () => {
      const html = await renderPro(locale, LAUNCH);
      const c = PRO_COPY[locale];
      const l = launchCopy(locale);
      const links = appLinks(locale, "pro");
      // No waitlist: no e-mail form, no consent box, no seat counter, no "Save my seat", no founder-group pill or badge.
      expect(html).not.toContain('name="email"');
      expect(html).not.toContain('name="consent"');
      expect(html).not.toContain('role="progressbar"');
      for (const s of [c.hero.cta, c.pricing.proCta, c.final.title, c.hero.pill2.split("{")[0], c.pricing.badge2.split("{")[0], c.final.subFull, c.faq.items[FAQ_JOIN_LIST].q, c.faq.items[FAQ_GROUPS].q, c.faq.items[FAQ_FOR_LIFE].q, c.faq.items[FAQ_FOR_LIFE].a]) {
        expect(html, s).not.toContain(s.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/'/g, "&#x27;"));
      }
      // App buttons (hero, price cards, final call), the founders note and the new FAQ.
      expect(html).toContain(`href="${links.signup}"`);
      expect(html).toContain(`href="${links.login}"`);
      expect(html.split(`href="${links.signup}"`).length - 1).toBe(4);
      expect(html).toContain(l.pill.replace(/'/g, "&#x27;"));
      expect(html).toContain(l.founders.replace(/'/g, "&#x27;"));
      expect(html).toContain(l.faqFounders.q.replace(/'/g, "&#x27;"));
      // JSON-LD: the normal price, on sale now; the FAQ schema follows the page.
      expect(html).toContain("https://schema.org/InStock");
      expect(html).not.toContain("https://schema.org/PreOrder");
      expect(html).toContain('"price":"29.00"');
      expect(html).not.toContain('"price":"24.00"');
    });
  }

  it("launched: the price card shows the normal price new accounts pay, without the founder strike-through", async () => {
    const html = await renderPro("pt", LAUNCH);
    expect(html).toMatch(/29\u00a0€/);
    expect(html).not.toContain("<s ");
    expect(html).toContain(launchCopy("pt").badge);
  });
});

describe("/pro v3 landing (launch live, pro_landing_v3 on by default)", () => {
  for (const locale of routing.locales) {
    it(`${locale}: v3 renders with its own copy, App links with src, the normal price and no waitlist`, async () => {
      const html = await renderPro(locale, LAUNCH_V3);
      const v3 = (await import(`./i18n/v3/${locale}.json`)).default as Record<string, unknown>;
      const app = appLinks(locale, "pro").signup.replace(/\/register.*$/, "");
      expect(html).toContain('class="p3"');
      expect(html).toContain(String(v3["hero.cta1"]).replace(/'/g, "&#x27;"));
      // Every App button keeps where the click came from; the yearly card carries the yearly plan.
      for (const src of ["pro_hero", "pro_free", "pro_monthly", "pro_stack", "pro_final"]) expect(html).toContain(`href="${app}/register?src=${src}"`);
      expect(html).toContain(`href="${app}/finance"`);
      expect(html).not.toContain('href="#"');
      // No waitlist, no founder seats, no placeholder left in the text.
      expect(html).not.toContain('name="email"');
      expect(html).not.toMatch(/\{(c|cc|day|month|date)\}/);
      // JSON-LD: the normal price on sale now, and the v3 FAQ.
      expect(html).toContain("https://schema.org/InStock");
      expect(html).toContain('"price":"29.00"');
      expect(html).toContain('"price":"290.00"');
      expect(html).toContain('"@type":"FAQPage"');
    });
  }

  it("the per-day prices come from the price shown (normal: 29 €/month → 0,97 €/day; 290 €/year → 0,79 €/day, 24,17 €/month)", async () => {
    expect(await renderPro("pt", LAUNCH_V3)).toMatch(/0,97\u00a0€ por dia/);
    const { payload } = await buildProV3("pt", null, false);
    expect(payload.price).toEqual({ month: "29\u00a0€", year: "290\u00a0€", monthDay: "0,97\u00a0€", yearDay: "0,79\u00a0€", yearMonth: "24,17\u00a0€" });
    // Regional price (lower-income countries) moves the per-day figures with it.
    const regional = (await buildProV3("pt", "IN", true)).payload.price;
    expect(regional.month).not.toBe(payload.price.month);
    expect(regional.monthDay).not.toBe(payload.price.monthDay);
  });

  it("real figures only: proof row from the site figures, map from the Worldwide snapshot", async () => {
    const html = await renderPro("en", LAUNCH_V3);
    expect(html).toContain('data-count="150"');
    expect(html).toContain('data-count="7010234"');
    expect(html).toContain('id="wmap"');
    const { payload } = await buildProV3("en", "GB", false);
    expect(payload.origin).toBe("GB");
    expect(payload.heroRows[0].href).toBe("/jobs/tech-startups/backend-engineer-acme-1");
    expect(payload.map.regionFor.GB).toBe(300);
  });

  it("pro_landing_v3=off brings back the previous launched page", async () => {
    const html = await renderPro("en", LAUNCH);
    expect(html).not.toContain('class="p3"');
    expect(html).toContain(launchCopy("en").badge.replace(/'/g, "&#x27;"));
  });
});


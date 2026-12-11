import { createElement as h, type ReactElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { appLinks, launchCopy } from "@/lib/pro/launch";
import en from "@/messages/en.json";

/**
 * Site entry points at the public launch of SOJI Pro (launch plan §5.7): home band, header, announcement bar and the in-context
 * Pro cards, plus the popup on "Apply". Off, each renders as before; on, they advertise the App sign-up. The data layer is mocked.
 */

const state = vi.hoisted(() => ({ live: false, settings: {} as Record<string, string> }));

vi.mock("next/image", () => ({ default: (p: { src: string; alt: string }) => h("img", { src: p.src, alt: p.alt }) }));
vi.mock("@/i18n/navigation", () => ({
  Link: (p: { href: string; children?: ReactNode; className?: string }) => h("a", { href: p.href, className: p.className }, p.children),
  usePathname: () => "/",
  useRouter: () => ({ replace: () => {} }),
}));
vi.mock("next/navigation", () => ({ usePathname: () => "/" }));
vi.mock("next-intl", () => ({
  useLocale: () => "en",
  useTranslations: (ns: string) => (k: string) => ((en as unknown as Record<string, Record<string, string>>)[ns] ?? {})[k] ?? k,
}));
vi.mock("next-intl/server", () => ({ getTranslations: async ({ namespace }: { namespace: string }) => (k: string) => ((en as unknown as Record<string, Record<string, string>>)[namespace] ?? {})[k] ?? k }));
vi.mock("@/lib/pro/waitlist", () => ({ waitlistState: async () => ({ wave: 2, total: 50, taken: 12, left: 38, price: { month: 2400, year: 24000 } }) }));
vi.mock("@/lib/announcements", () => ({ getAnnouncements: async () => [{ kind: "fresh", count: 12 }, { kind: "newsletter" }] }));
vi.mock("@/lib/app/settings", async (orig) => {
  const real = await orig<typeof import("@/lib/app/settings")>();
  return { ...real, readPublicLaunch: async () => state.live, getAppSettings: async () => real.parseAppSettings((k) => state.settings[k]) };
});
vi.mock("@/app/actions/pro-waitlist", () => ({
  joinProWaitlist: async () => ({ ok: true }),
  confirmProSeat: async () => ({ state: "invalid" }),
  leaveProWaitlist: async () => false,
  resendProSeatLink: async () => "sent",
  proSampleJobs: async () => null,
}));
vi.mock("@/lib/track", () => ({ track: () => {} }));

const { ProHomeBand, ProCta } = await import("./pro-promo");
const { SiteHeader } = await import("@/components/site-header");
const { Announcements } = await import("@/components/announcements");
const { proApplyGate } = await import("@/lib/pro/apply-gate");
const { ProApplyDialog } = await import("./pro-apply-gate");
const { ConfirmSeat } = await import("./confirm-seat");
const { proCopy } = await import("@/lib/pro/copy");

const render = async (el: Promise<ReactElement | null> | ReactElement | null) => renderToStaticMarkup((await el) as ReactElement);

beforeEach(() => {
  state.live = false;
  state.settings = {};
});

describe("home band", () => {
  it("off: links to /pro with the founder seat line", async () => {
    const html = await render(ProHomeBand({ locale: "en" }));
    expect(html).toContain('href="/pro?src=home"');
    expect(html).toContain("38 founder seats left at €24/month");
    expect(html).not.toContain("/app/register");
  });
  it("on: sign-up first, /pro second, no seat line", async () => {
    state.live = true;
    const html = await render(ProHomeBand({ locale: "pt" }));
    expect(html).toContain(`href="${appLinks("pt", "home").signup}"`);
    expect(html).toContain(launchCopy("pt").home.cta);
    expect(html).toContain('href="/pro?src=home"');
    expect(html).not.toContain("lugares de fundador");
  });
});

describe("in-context Pro card", () => {
  it("off: seat line shown; on: seat line gone, card still leads to /pro", async () => {
    expect(await render(ProCta({ locale: "en", kind: "job" }))).toContain("founder seats left");
    state.live = true;
    const html = await render(ProCta({ locale: "en", kind: "job" }));
    expect(html).not.toContain("founder seats");
    expect(html).toContain('href="/pro?src=job"');
  });
});

describe("header", () => {
  const launch = { ...launchCopy("en").header, signupHref: appLinks("en", "menu").signup, loginHref: appLinks("en", "menu").login };
  it("off: the Pro founders button, no App links", () => {
    const html = renderToStaticMarkup(h(SiteHeader, {}));
    expect(html).toContain('href="/pro"');
    expect(html).toContain(en.nav.proButton);
    expect(html).not.toContain("/app/");
  });
  it("on: the button becomes the App sign-up, with a sign-in link; the emoji stays", () => {
    const html = renderToStaticMarkup(h(SiteHeader, { launch }));
    expect(html).toContain('href="/app/register?src=menu"');
    expect(html).toContain('href="/app/login"');
    expect(html).toContain(launch.signup);
    expect(html).not.toContain(en.nav.proButton);
    expect(html.split("✨").length).toBe(renderToStaticMarkup(h(SiteHeader, {})).split("✨").length);
  });
  it("on (QA 2026-12-07): the logo never shrinks, the desktop menu starts at xl, the menu button reports aria-expanded", () => {
    const on = renderToStaticMarkup(h(SiteHeader, { launch }));
    expect(on).toContain('class="flex shrink-0 items-center"');
    expect(on).toContain('<nav class="hidden items-center gap-5 xl:flex">');
    expect(on).toContain('<div class="hidden items-center gap-2.5 xl:flex">');
    expect(on).toMatch(/class="flex size-11 [^"]* xl:hidden" aria-label="Menu" aria-expanded="false"/);
    expect(on).not.toContain("lg:flex");
    const off = renderToStaticMarkup(h(SiteHeader, {}));
    expect(off).not.toContain("shrink-0");
    expect(off).toContain('<nav class="hidden items-center gap-6 lg:flex">');
    expect(off).toContain('aria-label="Menu"><svg');
  });
});

describe("announcement bar", () => {
  it("off: live job facts only; on: the App sign-up goes first", async () => {
    const off = await render(Announcements({ locale: "en" }));
    expect(off).not.toContain(launchCopy("en").announce.text);
    state.live = true; // the layout passes the flag; the bar never reads the switch itself
    expect(await render(Announcements({ locale: "en" }))).toBe(off);
    const on = await render(Announcements({ locale: "en", launch: true }));
    expect(on).toContain(launchCopy("en").announce.text);
    expect(on).toContain('href="/app/register?src=announce"');
  });
  it("on: the App link keeps PT/ES and sends fr/de/it/hi to the English App (no /fr/app/... hop)", async () => {
    expect(await render(Announcements({ locale: "pt", launch: true }))).toContain('href="/pt/app/register?src=announce"');
    for (const l of ["fr", "de", "it", "hi"]) {
      const html = await render(Announcements({ locale: l, launch: true }));
      expect(html, l).toContain('href="/app/register?src=announce"');
      expect(html, l).not.toContain(`/${l}/app/`);
    }
  });
});

describe("popup on Apply", () => {
  const LAUNCH = { app_public_launch: "true", app_enabled: "true" };
  const job = { ref: "mercor-ai-trainer", title: "AI Trainer" };
  const dialog = async (locale: string) => {
    const gate = await proApplyGate(locale);
    return { gate, html: renderToStaticMarkup(h(ProApplyDialog, { gate: gate!, job, onContinue: () => {}, onMatch: () => {} })) };
  };

  it("off: exactly as production, a founder seat at the open group's price", async () => {
    const { gate, html } = await dialog("en");
    expect(gate).toMatchObject({ mode: "seat", monthCents: 2400 });
    expect(html).toContain("Free week: 1 tailored CV included. Then €24/month.");
    expect(html).not.toContain("/app/register");
    expect(html).toMatch(/<button[^>]*data-primary/);
  });

  it("off with the App, billing and sign-ups on: the existing free-week link, unchanged", async () => {
    state.settings = { app_enabled: "true", app_billing_enabled: "true" };
    expect(await proApplyGate("en")).toMatchObject({ mode: "open", monthCents: 2400 });
  });

  it("launch without the App or with admissions paused: still the founder seat", async () => {
    state.settings = { app_public_launch: "true" };
    expect(await proApplyGate("en")).toMatchObject({ mode: "seat" });
    state.settings = { ...LAUNCH, app_admissions_open: "false" };
    expect(await proApplyGate("en")).toMatchObject({ mode: "seat" });
  });

  it("launch: invites to create an App account at the normal price, never a seat (billing off or on)", async () => {
    for (const settings of [LAUNCH, { ...LAUNCH, app_billing_enabled: "true" }]) {
      state.settings = settings;
      const { gate, html } = await dialog("en");
      expect(gate).toMatchObject({ mode: "open", monthCents: 2900 });
      expect(html).toContain('href="/app/register?src=apply&amp;job=mercor-ai-trainer"');
      expect(html).toContain("Free week: 1 tailored CV included. Then €29/month.");
      expect(html).not.toContain("€24");
      expect(html).not.toMatch(/<button[^>]*data-primary/);
      expect(html).toMatch(/<a[^>]*data-primary/);
      // Funnel audit F0.6: the link says what it is (an account) and what happens next, in every language.
      expect(html).toContain("Create a free account and prepare it");
      expect(html).toContain("No card needed.");
    }
  });

  it("launch: PT keeps its App, fr/de/it/hi land on the English App sign-up", async () => {
    state.settings = LAUNCH;
    expect((await dialog("pt")).html).toContain('href="/pt/app/register?src=apply&amp;job=mercor-ai-trainer"');
    for (const l of ["fr", "de", "it", "hi"]) expect((await dialog(l)).html, l).toContain('href="/app/register?src=apply&amp;job=mercor-ai-trainer"');
  });
});

describe("expired confirmation link", () => {
  const props = { c: proCopy("en", 0), token: "a".repeat(64), initial: { state: "expired" } as const, prices: { 1: "€19", 2: "€24" }, total: 50, sample: { locale: "en", countries: [], fields: [], defaultCountry: "" } };
  it("off: the production text (leave your e-mail again on /pro), no button", () => {
    const html = renderToStaticMarkup(h(ConfirmSeat, props));
    expect(html).toContain(props.c.confirm.expiredBody);
    expect(html).not.toContain("<button");
  });
  it("launch: offers a new link to the same e-mail, in every language", () => {
    for (const l of ["en", "pt", "es", "fr", "de", "it", "hi"]) {
      const resend = launchCopy(l).resend;
      const html = renderToStaticMarkup(h(ConfirmSeat, { ...props, resend }));
      expect(html, l).toContain(resend.body);
      expect(html, l).toContain(resend.button.replace(/'/g, "&#x27;"));
      expect(html, l).not.toContain(props.c.confirm.expiredBody);
    }
  });
});

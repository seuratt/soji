import { createElement as h, type ReactElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { appLinks, launchCopy } from "@/lib/pro/launch";
import en from "@/messages/en.json";

/**
 * Site entry points at the public launch of SOJI Pro (launch plan §5.7): home band, header, announcement bar and the in-context
 * Pro cards. Off, each renders as before; on, they advertise the App sign-up. The data layer is mocked.
 */

const state = vi.hoisted(() => ({ live: false }));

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
vi.mock("@/lib/app/settings", async (orig) => ({ ...(await orig<typeof import("@/lib/app/settings")>()), readPublicLaunch: async () => state.live }));

const { ProHomeBand, ProCta } = await import("./pro-promo");
const { SiteHeader } = await import("@/components/site-header");
const { Announcements } = await import("@/components/announcements");

const render = async (el: Promise<ReactElement | null> | ReactElement | null) => renderToStaticMarkup((await el) as ReactElement);

beforeEach(() => {
  state.live = false;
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
});

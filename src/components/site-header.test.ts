import { createElement as h, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import en from "@/messages/en.json";

/** Site header menu (Pedro, 2026-12-15): order, dropdown icons and the active entry following the current page. */

const nav = vi.hoisted(() => ({ path: "/" }));
vi.mock("next/image", () => ({ default: () => null }));
vi.mock("@/i18n/navigation", () => ({
  Link: (p: { href: string; children?: ReactNode; className?: string; "aria-current"?: string }) =>
    h("a", { href: p.href, className: p.className, "aria-current": p["aria-current"] }, p.children),
  usePathname: () => nav.path,
}));
vi.mock("next-intl", () => ({
  useTranslations: (ns: string) => (k: string) => ((en as unknown as Record<string, Record<string, string>>)[ns] ?? {})[k] ?? k,
}));
vi.mock("@/components/language-switcher", () => ({ LanguageSwitcher: () => null }));
vi.mock("@/hooks/use-saved-jobs", () => ({ useSavedJobs: () => ({ saved: [] }) }));

const { SiteHeader, activeSection, activeItem } = await import("./site-header");
const render = () => renderToStaticMarkup(h(SiteHeader, { worldLabel: "Worldwide jobs", techLabel: "Tech & Startups" }));
const desktopNav = (html: string) => /<nav class="hidden[^"]*">([\s\S]*?)<\/nav>/.exec(html)![1];

beforeEach(() => { nav.path = "/"; });

describe("order", () => {
  it("Home, SOJI Pro, Jobs ▾, Free tools ▾, Blog, About", () => {
    const html = desktopNav(render());
    const at = (s: string) => html.indexOf(s);
    const order = [`href="/"`, `href="/pro"`, `>${en.nav.jobs}<`, `href="/jobs"`, `href="/jobs/worldwide"`, `href="/jobs/tech-startups"`,
      `>${en.nav.tools}<`, `href="/cv-review"`, `href="/tools"`, `href="/blog"`, `href="/about"`];
    order.forEach((s) => expect(at(s), s).toBeGreaterThan(-1));
    for (let i = 1; i < order.length; i++) expect(at(order[i - 1]), `${order[i - 1]} before ${order[i]}`).toBeLessThan(at(order[i]));
  });
  it("dropdown items carry an svg line icon, no emoji, and stay in the HTML while closed", () => {
    const html = desktopNav(render());
    for (const href of ["/jobs", "/jobs/worldwide", "/jobs/tech-startups", "/cv-review", "/pay-index", "/freelance-calculator", "/tools"]) {
      expect(html).toMatch(new RegExp(`<a href="${href}"[^>]*><svg[^>]*lucide`));
    }
    expect(html).not.toMatch(/\p{Extended_Pictographic}/u);
    expect((html.match(/<ul [^>]*hidden=""/g) ?? []).length).toBe(2);
    expect((html.match(/aria-haspopup="true"/g) ?? []).length).toBe(2);
  });
});

describe("active entry", () => {
  it("maps paths to sections", () => {
    const tools = ["/cv-review", "/pay-index", "/freelance-calculator", "/tools"];
    expect(activeSection("/")).toBe("home");
    expect(activeSection("/pro")).toBe("pro");
    expect(activeSection("/pro/vs")).toBe("pro");
    expect(activeSection("/process")).toBe(null);
    expect(activeSection("/jobs")).toBe("jobs");
    expect(activeSection("/jobs/worldwide/pt")).toBe("jobs");
    expect(activeSection("/jobs/tech-startups")).toBe("jobs");
    expect(activeSection("/tools/scam-check")).toBe("tools");
    expect(activeSection("/pay-index", tools)).toBe("tools");
    expect(activeSection("/blog/some-post")).toBe("blog");
    expect(activeSection("/about/pedro-serra")).toBe("about");
    expect(activeSection("/privacy")).toBe(null);
    expect(activeSection("/saved")).toBe(null);
    expect(activeItem("/jobs/worldwide/pt", ["/jobs", "/jobs/worldwide", "/jobs/tech-startups"])).toBe("/jobs/worldwide");
    expect(activeItem("/jobs/some-role", ["/jobs", "/jobs/worldwide"])).toBe("/jobs");
  });
  it("home: only Home is current", () => {
    const html = desktopNav(render());
    expect(html.match(/aria-current="page"/g)?.length).toBe(1);
    expect(html).toMatch(/<a href="\/"[^>]*aria-current="page"/);
  });
  it("worldwide page: Jobs trigger highlighted, the worldwide item current, AI jobs not", () => {
    nav.path = "/jobs/worldwide";
    const html = desktopNav(render());
    expect(html).toMatch(/<a href="\/jobs\/worldwide"[^>]*aria-current="page"/);
    expect(html).not.toMatch(/<a href="\/jobs"[^>]*aria-current/);
    expect(html).not.toMatch(/<a href="\/"[^>]*aria-current/);
    expect(/<button[^>]*>[\s\S]*?<\/button>/.exec(html)![0]).toContain("text-accent-strong");
  });
  it("other pages: nothing active", () => {
    nav.path = "/privacy";
    const html = desktopNav(render());
    expect(html).not.toContain("aria-current");
    expect(html).not.toContain("text-accent-strong");
  });
});

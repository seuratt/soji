import { describe, expect, it } from "vitest";
import { createElement as h } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { BackLink, PageHeader } from "./page-header";

const html = (props: Parameters<typeof PageHeader>[0]) => renderToStaticMarkup(h(PageHeader, props));
const noop = () => {};

describe("PageHeader (APP-512)", () => {
  it("renders one h1 with the description under it and no actions when none are given", () => {
    const out = html({ title: "Dinheiro", description: "Registo pessoal." });
    expect(out.match(/<h1/g)).toHaveLength(1);
    expect(out).toContain('<h1 class="v2-title v2-ph-title">Dinheiro</h1><p class="v2-ph-desc">Registo pessoal.</p>');
    expect(out).not.toContain("v2-ph-actions");
  });

  it("order: back link, then title row, then tabs", () => {
    const out = html({ title: "Cofre", back: { href: "/pt/app/finance", label: "Dinheiro" }, tabs: h("nav", { id: "tabs" }) });
    const back = out.indexOf("v2-back");
    const title = out.indexOf("<h1");
    const tabs = out.indexOf('id="tabs"');
    expect(back).toBeGreaterThan(-1);
    expect(back).toBeLessThan(title);
    expect(title).toBeLessThan(tabs);
  });

  it("shows exactly one primary button (brand) and the secondary as secondary", () => {
    const out = html({
      title: "T",
      primary: { label: "Ganho", onSelect: noop },
      secondary: { label: "Ferramentas", onSelect: noop },
      menuLabel: "Mais ações",
    });
    expect(out.match(/v2-btn--primary/g)).toHaveLength(1);
    expect(out.match(/v2-btn--secondary/g)).toHaveLength(1);
  });

  it("the ⋯ exists for mobile when there is a primary or secondary, and only shows on desktop when there is a menu", () => {
    const narrowOnly = html({ title: "T", primary: { label: "Ganho", onSelect: noop }, menuLabel: "Mais ações" });
    expect(narrowOnly).toMatch(/<span class="v2-ph-narrow"><button[^>]*aria-label="Mais ações"/);
    const withMenu = html({ title: "T", menu: [{ label: "Exportar", onSelect: noop }], menuLabel: "Mais ações" });
    expect(withMenu).toMatch(/<span class=""><button[^>]*aria-label="Mais ações"/);
  });

  it("a primary hidden on mobile with no menu leaves no ⋯", () => {
    const out = html({ title: "T", primary: { label: "Ganho", onSelect: noop, mobile: "hide" } });
    expect(out).not.toContain("aria-label=");
  });

  it("an href action renders a link styled as a button", () => {
    const out = html({ title: "T", primary: { label: "Ver vagas", href: "/pt/app/jobs" } });
    expect(out).toMatch(/<a class="v2-btn v2-btn--primary[^"]*"[^>]*href="\/pt\/app\/jobs"/);
  });

  it("a disabled primary carries its reason for assistive tech", () => {
    const out = html({ title: "T", primary: { label: "Preparar", disabled: true, disabledReason: "Usaste as 10." } });
    expect(out).toContain("Usaste as 10.");
    expect(out).toMatch(/aria-disabled="true"/);
  });
});

describe("BackLink (APP-512)", () => {
  it("is a link with a decorative arrow and the label as its name", () => {
    const out = renderToStaticMarkup(h(BackLink, { href: "/pt/app/finance", label: "Dinheiro" }));
    expect(out).toMatch(/^<a class="v2-back"[^>]*href="\/pt\/app\/finance"/);
    expect(out).toContain('aria-hidden="true"');
    expect(out).toContain("<span>Dinheiro</span>");
  });
});

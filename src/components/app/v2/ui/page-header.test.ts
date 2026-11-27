import { describe, expect, it } from "vitest";
import { createElement as h } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { BackLink, PageHeader, menuItemState, pageMenuPlan } from "./page-header";
import { LAYERS_COPY } from "@/lib/app/copy-layers";

const html = (props: Parameters<typeof PageHeader>[0]) => renderToStaticMarkup(h(PageHeader, props));
const noop = () => {};

describe("PageHeader (APP-512)", () => {
  it("renders one h1 with the description under it and no actions when none are given", () => {
    const out = html({ title: "Dinheiro", description: "Registo pessoal." });
    expect(out.match(/<h1/g)).toHaveLength(1);
    expect(out).toContain('<h1 class="v2-title v2-ph-title">Dinheiro</h1><p class="v2-ph-desc">Registo pessoal.</p>');
    expect(out).not.toContain("v2-ph-actions");
  });

  it("greeting variant (APP-521): display h1 and the state line as body text, still one h1", () => {
    const out = html({ title: "Bom dia, Ana", description: h("span", null, "Quinta · ", h("b", null, "4 coisas"), " para hoje."), variant: "greeting" });
    expect(out.match(/<h1/g)).toHaveLength(1);
    expect(out).toContain('class="v2-ph v2-ph--greeting"');
    expect(out).toContain('<h1 class="v2-display v2-ph-title">Bom dia, Ana</h1>');
    expect(out).toContain("<b>4 coisas</b>");
    expect(html({ title: "T" })).not.toContain("v2-ph--greeting");
  });

  it("descriptionWrap (APP-532 C) adds the class that lets the description wrap in full", () => {
    expect(html({ title: "T", description: "D", descriptionWrap: true })).toContain("v2-ph--wrapdesc");
    expect(html({ title: "T", description: "D" })).not.toContain("v2-ph--wrapdesc");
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

describe("PageHeader ⋯ rules (APP-512, review)", () => {
  it("without menuLabel the ⋯ uses the copy default, never an ellipsis", () => {
    const out = html({ title: "T", menu: [{ label: "Exportar", onSelect: noop }] });
    expect(out).not.toContain('aria-label="…"');
    // Outside a route the locale falls back to the default App locale.
    expect(Object.values(LAYERS_COPY).some((c) => out.includes(`aria-label="${c.moreActions}"`))).toBe(true);
    expect(LAYERS_COPY.pt.moreActions).toBe("Mais ações");
    expect(LAYERS_COPY.en.moreActions).toBe("More actions");
    expect(LAYERS_COPY.es.moreActions).toBe("Más acciones");
  });

  it("a loading menu item is disabled, busy and says it is loading", () => {
    expect(menuItemState({ label: "Exportar", loading: true, onSelect: noop }, "A carregar…")).toEqual({ disabled: true, busy: true, suffix: " · A carregar…" });
    expect(menuItemState({ label: "Preparar", disabled: true, disabledReason: "Sem quota." }, "A carregar…")).toEqual({ disabled: true, busy: false, suffix: " · Sem quota." });
    expect(menuItemState({ label: "Exportar", onSelect: noop }, "A carregar…")).toEqual({ disabled: false, busy: false, suffix: "" });
  });

  it("a ⋯ with only unavailable items is not rendered", () => {
    expect(pageMenuPlan(undefined, undefined, [{ label: "A", disabled: true }, { label: "B", loading: true }])).toMatchObject({ desktop: false, mobile: false });
    expect(pageMenuPlan({ label: "P", disabled: true }, undefined, [])).toMatchObject({ mobile: false });
    expect(pageMenuPlan({ label: "P", onSelect: noop }, undefined, [{ label: "A", disabled: true }])).toMatchObject({ desktop: false, mobile: true });
    const out = html({ title: "T", primary: { label: "Preparar", disabled: true, disabledReason: "Sem quota." }, menu: [{ label: "A", disabled: true }] });
    expect(out).not.toContain("v2-ph-narrow");
    expect(out).not.toMatch(/<span class=""><button/);
  });
});

describe("PageHeader secondary with choices (APP-516)", () => {
  const choices = { heading: "Alertas de vagas por e-mail", value: "DAILY", options: [{ value: "DAILY", label: "Diários · 08:00" }, { value: "OFF", label: "Desligados" }], onChange: noop };

  it("renders a secondary button that opens a menu (no action of its own)", () => {
    const out = html({ title: "Vagas", secondary: { label: "Alertas: diários", choices } });
    expect(out.match(/v2-btn--secondary/g)).toHaveLength(1);
    expect(out).toContain('aria-haspopup="menu"');
    expect(out).toContain("Alertas: diários");
  });

  it("mobile: 'hide' keeps it out of the ⋯ (the page offers it elsewhere below 900 px)", () => {
    expect(pageMenuPlan(undefined, { label: "Alertas", choices, mobile: "hide" }, [])).toMatchObject({ mobileFirst: [], mobile: false });
    expect(pageMenuPlan(undefined, { label: "Alertas", choices }, []).mobileFirst).toHaveLength(1);
    const out = html({ title: "Vagas", secondary: { label: "Alertas: diários", choices, mobile: "hide" } });
    expect(out).not.toContain("v2-ph-narrow");
  });

  it("a disabled setting renders a plain disabled button, not a menu", () => {
    const out = html({ title: "Vagas", secondary: { label: "Alertas", choices, disabled: true, disabledReason: "Só no Pro." } });
    expect(out).not.toContain('aria-haspopup="menu"');
    expect(out).toContain("disabled");
  });
});

describe("PageHeader items (APP-525)", () => {
  const items = [
    { label: "Cofre de impostos", href: "/pt/app/vault" },
    { label: "Relatório anual", href: "/pt/app/report" },
  ];
  it("a secondary with items is a menu button with a chevron, not an action", () => {
    const out = html({ title: "Dinheiro", secondary: { label: "Ferramentas", items } });
    expect(out.match(/v2-btn--secondary/g)).toHaveLength(1);
    expect(out).toContain('aria-haspopup="menu"');
    expect(out).toContain("Ferramentas");
  });
  it("mobile: 'hide' keeps the tools out of the ⋯; otherwise they go first", () => {
    expect(pageMenuPlan(undefined, { label: "Ferramentas", items, mobile: "hide" }, [])).toMatchObject({ mobileFirst: [], mobile: false });
    expect(pageMenuPlan(undefined, { label: "Ferramentas", items }, []).mobile).toBe(true);
  });
  it("an empty item list falls back to a plain button", () => {
    const out = html({ title: "Dinheiro", secondary: { label: "Ferramentas", items: [], onSelect: noop, mobile: "hide" } });
    expect(out).not.toContain('aria-haspopup="menu"');
    expect(out).toContain(">Ferramentas</button>");
  });
});

describe("PageHeader leading (APP-529)", () => {
  it("puts the leading node before the title, still one h1, and marks the header", () => {
    const out = html({ title: "Ana Martins", description: "Avaliadora · Portugal", leading: h("span", { className: "v2-avatar v2-avatar--lg", "aria-hidden": true }, "AM") });
    expect(out.match(/<h1/g)).toHaveLength(1);
    expect(out).toContain('class="v2-ph v2-ph--lead"');
    expect(out.indexOf("v2-ph-lead")).toBeLessThan(out.indexOf("<h1"));
    expect(html({ title: "T" })).not.toContain("v2-ph-lead");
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

import { readFileSync } from "node:fs";
import path from "node:path";
import { createElement as h } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { Banner } from "./banner";

const CSS = readFileSync(path.join(process.cwd(), "src/app/(app)/app-v2.css"), "utf8");

describe("Banner (APP-523)", () => {
  it("renders the title, a labelled progress bar and one primary link", () => {
    const html = renderToStaticMarkup(
      h(Banner, { "aria-label": "Configuração da conta", icon: h("svg"), title: "Configuração: 3 de 5 passos", progress: 60, progressLabel: "3 de 5", action: { label: "Continuar", href: "/pt/app/onboarding" } }),
    );
    expect(html).toContain('aria-label="Configuração da conta"');
    expect(html).toContain('role="progressbar"');
    expect(html).toContain('aria-valuenow="60"');
    expect(html).toContain("scaleX(0.6)");
    expect(html).toContain('href="/pt/app/onboarding"');
    expect((html.match(/data-variant="primary"/g) ?? []).length).toBe(1);
  });

  it("clamps the progress and omits the bar when not given", () => {
    expect(renderToStaticMarkup(h(Banner, { icon: null, title: "x", progress: 140 }))).toContain('aria-valuenow="100"');
    expect(renderToStaticMarkup(h(Banner, { icon: null, title: "x" }))).not.toContain("progressbar");
  });

  it("uses brand-soft and no border (not a card), and the invite row keeps its action on phones", () => {
    const banner = CSS.slice(CSS.indexOf('.v2-banner {'), CSS.indexOf("}", CSS.indexOf('.v2-banner {')));
    expect(banner).toContain("var(--v2-brand-soft)");
    expect(banner).not.toContain("border:");
    expect(CSS).toContain(".v2-row.v2-row--invite .v2-row-action.v2-hide-narrow { display: inline !important; }");
  });
});

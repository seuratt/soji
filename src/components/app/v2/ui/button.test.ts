import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { createElement as h } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { Button, buttonClasses } from "./button";

const html = (props: Record<string, unknown>, label = "Guardar") => renderToStaticMarkup(h(Button as never, props, label));

describe("Button v2 (APP-504)", () => {
  it("composes variant, size and block classes", () => {
    expect(buttonClasses({})).toBe("v2-btn v2-btn--primary");
    expect(buttonClasses({ variant: "secondary", size: "sm", block: true })).toBe("v2-btn v2-btn--secondary v2-btn--sm v2-btn--block");
    expect(buttonClasses({ variant: "icon", size: "lg" })).toBe("v2-btn v2-btn--icon v2-btn--lg");
  });

  it("is a type=button by default and never uses the shadcn opacity classes", () => {
    const out = html({});
    expect(out).toContain('type="button"');
    expect(out).toContain('data-variant="primary"');
    expect(out).not.toMatch(/opacity|disabled:/);
  });

  it("plain disabled is natively disabled", () => {
    const out = html({ disabled: true });
    expect(out).toContain('disabled=""');
    expect(out).not.toContain("aria-disabled");
  });

  it("disabledReason keeps the button focusable and describes it with a visible text below", () => {
    const out = html({ disabledReason: "Sem quota esta semana." });
    expect(out).not.toMatch(/\sdisabled=""/);
    expect(out).toContain('aria-disabled="true"');
    const id = /aria-describedby="([^"]+)"/.exec(out)?.[1];
    expect(id).toBeTruthy();
    expect(out).toContain(`<span id="${id}" class="v2-btn-reason">Sem quota esta semana.</span>`);
  });

  it("tooltip placement still has an always-present description for screen readers", () => {
    const out = html({ variant: "icon", "aria-label": "Registar horas", disabledReason: "Sem trabalhos ativos.", reasonPlacement: "tooltip" }, "");
    const id = /aria-describedby="([^"]+)"/.exec(out)?.[1];
    expect(out).toContain(`<span id="${id}" class="sr-only">Sem trabalhos ativos.</span>`);
    expect(out).toContain('aria-label="Registar horas"');
  });

  it("loading sets aria-busy and the loading hook for the spinner", () => {
    const out = html({ loading: true });
    expect(out).toContain('aria-busy="true"');
    expect(out).toContain('data-loading=""');
  });

  it("asChild renders the child element with the button classes", () => {
    const out = renderToStaticMarkup(h(Button as never, { asChild: true, variant: "secondary" }, h("a", { href: "/app/jobs" }, "Ver vagas")));
    expect(out).toMatch(/^<a [^>]*class="v2-btn v2-btn--secondary"/);
    expect(out).not.toContain('type="button"');
  });

  it("asChild disabled without reason leaves the tab order and is aria-disabled", () => {
    const out = renderToStaticMarkup(h(Button as never, { asChild: true, disabled: true }, h("a", { href: "/x" }, "Ir")));
    expect(out).toContain('aria-disabled="true"');
    expect(out).toContain('tabindex="-1"');
    const soft = renderToStaticMarkup(h(Button as never, { asChild: true, disabledReason: "Porque não." }, h("a", { href: "/x" }, "Ir")));
    expect(soft).not.toContain('tabindex="-1"');
  });

  it("forced states are exposed for the kit", () => {
    expect(html({ force: "press" })).toContain('data-force="press"');
  });

  it("loadingLabel shows a spinner and the text instead of the label, and stays busy (APP-517)", () => {
    const out = html({ loading: true, loadingLabel: "A preparar…" }, "Preparar");
    expect(out).toContain('aria-busy="true"');
    expect(out).toContain("data-loading-label");
    expect(out).toContain('<span class="v2-btn-spinner" aria-hidden="true"></span><span>A preparar…</span>');
    expect(out).not.toContain(">Preparar<");
  });

  it("loading without loadingLabel keeps the label (width) and has no inline spinner", () => {
    const out = html({ loading: true }, "Guardar");
    expect(out).toContain("Guardar");
    expect(out).not.toContain("v2-btn-spinner");
    expect(out).not.toContain("data-loading-label");
  });
});

describe("link button target size (APP-521 QA I2)", () => {
  const CSS = readFileSync(path.join(process.cwd(), "src/app/(app)/app-v2.css"), "utf8");
  it("has at least 24 px on desktop", () => {
    expect(CSS).toMatch(/\.v2-btn--link \{[^}]*min-height: 24px/);
  });
  it("gets a 44 px touch area on phones and tablets without growing the line", () => {
    expect(CSS).toMatch(/\[data-app-w="narrow"\], \[data-app-w="compact"\]\) \.v2-btn--link:not\(\[data-loading\]\)::after \{[^}]*height: 44px/);
  });
  it("wraps long text instead of overflowing (APP-531)", () => {
    expect(CSS).toMatch(/\.v2-btn--link \{[^}]*white-space: normal/);
  });

  it("M12 feedback: success draws a check over the label, error marks the button, loading wins", () => {
    const ok = html({ feedback: "success" });
    expect(ok).toContain('data-feedback="success"');
    expect(ok).toContain('class="v2-btn-check" aria-hidden="true"');
    expect(ok).toContain("Guardar"); // label kept for width and for screen readers
    const bad = html({ feedback: "error" });
    expect(bad).toContain('data-feedback="error"');
    expect(bad).not.toContain("v2-btn-check");
    const busy = html({ feedback: "success", loading: true });
    expect(busy).not.toContain("data-feedback");
    // asChild: the child owns its content, so no data-feedback (the label would stay transparent for good).
    const link = renderToStaticMarkup(h(Button as never, { asChild: true, feedback: "success" }, h("a", { href: "/x" }, "Abrir")));
    expect(link).not.toContain("data-feedback");
    expect(link).toContain(">Abrir</a>");
    const linkErr = renderToStaticMarkup(h(Button as never, { asChild: true, feedback: "error" }, h("a", { href: "/x" }, "Abrir")));
    expect(linkErr).toContain('data-feedback="error"');
    expect(busy).not.toContain("v2-btn-check");
  });

  it("M12 feedback motion comes from tokens and has a reduced-motion path without movement", () => {
    const css = readFileSync(path.join(process.cwd(), "src/app/(app)/app-v2.css"), "utf8");
    expect(css).toMatch(/--v2-dur-success:\s*900ms/);
    expect(css).toMatch(/\.v2-btn\[data-feedback="error"\] \{\s*animation: v2-btn-shake var\(--v2-dur-shake\)/);
    const reduced = css.slice(css.indexOf("Reduced motion keeps the feedback"));
    expect(reduced).toMatch(/animation: v2-btn-ring var\(--v2-dur-success\)/);
    expect(reduced.slice(0, 600)).not.toContain("v2-btn-shake");
  });
});


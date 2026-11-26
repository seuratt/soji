import { readFileSync } from "node:fs";
import path from "node:path";
import { createElement as h } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { FloatingBar } from "./floating-bar";

const CSS = readFileSync(path.join(process.cwd(), "src/app/(app)/app-v2.css"), "utf8");
const rule = (sel: string) => {
  const i = CSS.indexOf(`${sel} {`);
  return i < 0 ? "" : CSS.slice(i, CSS.indexOf("}", i));
};

describe("FloatingBar (APP-518)", () => {
  it("renders nothing without a selection", () => {
    expect(renderToStaticMarkup(h(FloatingBar, { open: false, label: "Vagas para comparar", children: "x" }))).toBe("");
  });

  it("is a labelled region, visible when no layer is open", () => {
    const html = renderToStaticMarkup(h(FloatingBar, { open: true, label: "Vagas para comparar", children: "2 de 3" }));
    expect(html).toContain('role="region"');
    expect(html).toContain('aria-label="Vagas para comparar"');
    expect(html).not.toContain("data-hidden");
    expect(html).not.toContain("inert");
  });

  it("is sticky (never covers the end of its content) and sits above the bottom bar and the + on phones", () => {
    expect(rule('.soji-app[data-ui="v2"] .v2-fbar-wrap')).toMatch(/position:\s*sticky/);
    expect(CSS).toMatch(/\[data-app-fab="1"\] \.v2-fbar-wrap \{ bottom: calc\(152px \+ env\(safe-area-inset-bottom\)\)/);
    expect(CSS).toMatch(/\.v2-fbar-wrap \{ bottom: calc\(var\(--v2-tabbar-h\)/);
  });

  it("is inverted and enters with the motion tokens", () => {
    const bar = rule('.soji-app[data-ui="v2"] .v2-fbar');
    expect(bar).toContain("background: var(--v2-fg)");
    expect(bar).toContain("color: var(--v2-bg)");
    expect(bar).toContain("animation: v2-fbar-in var(--v2-dur-base) var(--v2-ease-out)");
    expect(CSS).toContain("@keyframes v2-fbar-in { from { opacity: 0; transform: translateY(20px); } }");
  });

  it("lifts the toasts above itself (body data-app-fbar → useAppFloatingBar → Toaster offset)", () => {
    const bar = readFileSync(path.join(process.cwd(), "src/components/app/v2/ui/floating-bar.tsx"), "utf8");
    const toast = readFileSync(path.join(process.cwd(), "src/components/app/v2/ui/toast.tsx"), "utf8");
    const width = readFileSync(path.join(process.cwd(), "src/components/app/v2/hooks/use-app-width.ts"), "utf8");
    expect(bar).toContain("document.body.dataset.appFbar");
    expect(width).toContain('"data-app-fbar"');
    expect(toast).toContain("useAppFloatingBar()");
  });
});

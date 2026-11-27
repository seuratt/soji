import { readFileSync } from "node:fs";
import path from "node:path";
import { createElement as h } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { ProgressRing, progressRingValue } from "./progress-ring";

const CSS = readFileSync(path.join(process.cwd(), "src/app/(app)/app-v2.css"), "utf8");

describe("ProgressRing (APP-529)", () => {
  it("is decorative by default and shows the clamped percentage", () => {
    const out = renderToStaticMarkup(h(ProgressRing, { value: 88 }));
    expect(out).toContain('aria-hidden="true"');
    expect(out).toContain("--v2-ring-p:88");
    expect(out).toContain(">88%<");
    expect(out).not.toContain("role=");
  });

  it("is an image with a name only when labelled", () => {
    const out = renderToStaticMarkup(h(ProgressRing, { value: 40, size: "lg", label: "Perfil 40 % completo" }));
    expect(out).toContain('role="img"');
    expect(out).toContain('aria-label="Perfil 40 % completo"');
    expect(out).toContain("v2-ring--lg");
  });

  it("clamps and rounds", () => {
    expect(progressRingValue(140)).toBe(100);
    expect(progressRingValue(-3)).toBe(0);
    expect(progressRingValue(87.6)).toBe(88);
    expect(progressRingValue(Number.NaN)).toBe(0);
  });

  it("uses tokens only and a 12 px minimum for the value", () => {
    const ring = CSS.slice(CSS.indexOf(".v2-ring {"), CSS.indexOf("}", CSS.indexOf(".v2-ring {")));
    expect(ring).toContain("var(--v2-brand)");
    expect(ring).toContain("var(--v2-surface-3)");
    expect(CSS).toMatch(/\.v2-ring-value \{[^}]*font-size: 12px/);
  });
});

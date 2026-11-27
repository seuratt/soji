import { describe, expect, it } from "vitest";
import * as React from "react";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { renderToStaticMarkup } from "react-dom/server";
import { CountFilters, StatusDot } from "./count-filters";

describe("CountFilters (APP-519)", () => {
  it("label comes before the count in the DOM and there is no aria-label (name = visible text)", () => {
    const html = renderToStaticMarkup(
      React.createElement(CountFilters, { ariaLabel: "Filtrar", value: "SAVED", onChange: () => {}, items: [{ key: "SAVED", label: "Guardada", count: 3, dot: "guardada" as const }] }),
    );
    expect(html).not.toContain("aria-label=\"Guardada");
    expect(html.indexOf("Guardada")).toBeLessThan(html.indexOf(">3<") === -1 ? html.indexOf(" 3<") : html.indexOf(">3<"));
    expect(html).toContain('aria-pressed="true"');
  });

  it("StatusDot has event tones brand and success with their own token (APP-522)", () => {
    expect(renderToStaticMarkup(React.createElement(StatusDot, { tone: "brand" }))).toContain("v2-sdot--brand");
    expect(renderToStaticMarkup(React.createElement(StatusDot, { tone: "success" }))).toContain("v2-sdot--success");
    const css = readFileSync(join(process.cwd(), "src/app/(app)/app-v2.css"), "utf8");
    expect(css).toMatch(/\.v2-sdot--brand \{ background: var\(--v2-brand\); \}/);
    expect(css).toMatch(/\.v2-sdot--success \{ background: var\(--v2-success\); \}/);
  });
});

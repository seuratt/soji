import { describe, expect, it } from "vitest";
import * as React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { CountFilters } from "./count-filters";

describe("CountFilters (APP-519)", () => {
  it("label comes before the count in the DOM and there is no aria-label (name = visible text)", () => {
    const html = renderToStaticMarkup(
      React.createElement(CountFilters, { ariaLabel: "Filtrar", value: "SAVED", onChange: () => {}, items: [{ key: "SAVED", label: "Guardada", count: 3, dot: "guardada" as const }] }),
    );
    expect(html).not.toContain("aria-label=\"Guardada");
    expect(html.indexOf("Guardada")).toBeLessThan(html.indexOf(">3<") === -1 ? html.indexOf(" 3<") : html.indexOf(">3<"));
    expect(html).toContain('aria-pressed="true"');
  });
});

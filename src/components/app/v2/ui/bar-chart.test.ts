import { describe, expect, it } from "vitest";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { BarChart, barChartSummary, barKeyTarget } from "./bar-chart";
import { dialogFocusTarget } from "./dialog";

describe("BarChart (APP-526)", () => {
  const items = [
    { key: "a", label: "set", value: 100, valueText: "1,00 €" },
    { key: "b", label: "nov", value: 200, valueText: "2,00 €", current: true },
  ];

  it("is a named group; each bar is reachable and named with its value; one tab stop on the current period", () => {
    expect(barChartSummary("Recebido nos últimos meses", items)).toBe("Recebido nos últimos meses: set 1,00 €, nov 2,00 €.");
    const html = renderToStaticMarkup(createElement(BarChart, { items, ariaLabel: barChartSummary("Recebido", items) }));
    expect(html).toContain('role="group" aria-label="Recebido: set 1,00 €, nov 2,00 €."');
    expect(html).toContain('aria-label="set 1,00 €" tabindex="-1"');
    expect(html).toContain('aria-label="nov 2,00 €" tabindex="0"');
    expect(html).toContain("v2-bars-tip");
  });

  it("arrow keys, Home and End move between bars (QA M2)", () => {
    expect(barKeyTarget("ArrowRight", 0, 3)).toBe(1);
    expect(barKeyTarget("ArrowRight", 2, 3)).toBe(2);
    expect(barKeyTarget("ArrowLeft", 0, 3)).toBe(0);
    expect(barKeyTarget("Home", 2, 3)).toBe(0);
    expect(barKeyTarget("End", 0, 3)).toBe(2);
    expect(barKeyTarget("Enter", 0, 3)).toBeNull();
  });

  it("scales bars to the largest value and marks the current one", () => {
    const html = renderToStaticMarkup(createElement(BarChart, { items, ariaLabel: "x" }));
    expect(html).toContain("height:50%");
    expect(html).toContain("height:100%");
    expect(html.match(/data-current/g)?.length).toBe(1);
  });
});

/** `.v2-money` is the single main money figure of a screen (APP-526): only Dinheiro › Resumo and the kit may use it. */
describe(".v2-money is reserved", () => {
  const ROOT = process.cwd();
  const walk = (d: string): string[] => readdirSync(d).flatMap((n) => (statSync(join(d, n)).isDirectory() ? walk(join(d, n)) : /\.tsx?$/.test(n) && !/\.test\./.test(n) ? [join(d, n)] : []));
  it("appears only in the money summary and the kit", () => {
    const users = walk(join(ROOT, "src/components"))
      .filter((f) => /["'\s`]v2-money["'\s`]/.test(readFileSync(f, "utf8")))
      .map((f) => f.replace(ROOT + "/", ""));
    expect(users.sort()).toEqual(["src/components/app/v2/kit/foundations-demo.tsx", "src/components/app/v2/screens/money/summary.tsx"]);
  });
});

describe("Dialog initialFocus (APP-526 QA M5)", () => {
  const root = (has: { field?: boolean; title?: boolean }) => {
    const field = { id: "field" } as unknown as HTMLElement;
    const title = { id: "title" } as unknown as HTMLElement;
    return {
      querySelector: (sel: string) =>
        sel === "[data-v2-autofocus]" ? (has.field ? field : null) : sel === ".v2-layer-title" ? (has.title ? title : null) : (has.title ? title : has.field ? field : null),
    } as unknown as ParentNode;
  };
  it("title by default (first match); the field with initialFocus=field; falls back to the title", () => {
    expect((dialogFocusTarget(root({ field: true, title: true })) as unknown as { id: string }).id).toBe("title");
    expect((dialogFocusTarget(root({ field: true, title: true }), "field") as unknown as { id: string }).id).toBe("field");
    expect((dialogFocusTarget(root({ title: true }), "field") as unknown as { id: string }).id).toBe("title");
    expect(dialogFocusTarget(null)).toBeNull();
  });
});

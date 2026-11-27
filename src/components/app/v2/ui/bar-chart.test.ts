import { describe, expect, it } from "vitest";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { BarChart, barChartSummary } from "./bar-chart";

describe("BarChart (APP-526)", () => {
  const items = [
    { key: "a", label: "set", value: 100, valueText: "1,00 €" },
    { key: "b", label: "nov", value: 200, valueText: "2,00 €", current: true },
  ];

  it("is one image with a text summary of every value", () => {
    expect(barChartSummary("Recebido nos últimos meses", items)).toBe("Recebido nos últimos meses: set 1,00 €, nov 2,00 €.");
    const html = renderToStaticMarkup(createElement(BarChart, { items, ariaLabel: barChartSummary("Recebido", items) }));
    expect(html).toContain('role="img"');
    expect(html).toContain('aria-label="Recebido: set 1,00 €, nov 2,00 €."');
    expect(html).toContain('title="nov · 2,00 €"');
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

import { readFileSync } from "node:fs";
import path from "node:path";
import { createElement as h } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { JOBS_COPY } from "@/lib/app/copy-jobs";
import { jobWhere } from "@/lib/app/job-row";
import { techLocation } from "@/lib/app/tech-feed";
import type { SojiJob } from "@/lib/app/jobs-feed";
import { PayCell, WhereCell } from "./compare";

const c = JOBS_COPY.pt;
const CSS = readFileSync(path.join(process.cwd(), "src/app/(app)/app-v2.css"), "utf8");
const job = (over: Partial<SojiJob>): SojiJob =>
  ({ slug: "x", title: "T", company: "Co", createdAt: "2026-11-20T00:00:00Z", salary: { min: null, max: null, currency: "USD" }, status: null, earlyUntil: null, source: "soji", score: null, elig: null, matched: false, ...over }) as SojiJob;

describe("Compare dialog cells (APP-518)", () => {
  it("Tarifa shows real values plainly (the row CSS makes them fg 550) and 'Não indicado' in fg-3", () => {
    expect(renderToStaticMarkup(h(PayCell, { job: job({ salary: { min: 45, max: 60, currency: "USD" } }), c, locale: "pt" }))).toBe("45–60 US$/h");
    expect(renderToStaticMarkup(h(PayCell, { job: job({}), c, locale: "pt" }))).toContain('class="text-v2-fg-3"');
    expect(CSS).toContain('.v2-cmp-table tr[data-row="pay"] td { color: var(--v2-fg); font-weight: 550; }');
  });

  it("Onde uses the App pt-PT names, short, with 'Ver todos (42)' collapsed", () => {
    const codes = ["AT","BE","BG","HR","CY","CZ","DK","EE","FI","FR","DE","GR","HU","IE","IT","LV","LT","LU","MT","NL","PL","PT","RO","SK","SI","ES","SE","GB","CH","NO","IS","LI","AL","AD","BA","ME","MK","RS","UA","MD","MC","SM"];
    const j = job({ source: "tech", location: techLocation(codes), remote: true });
    const where = jobWhere(j, "pt", c.v2);
    expect(where.label).toBe("Áustria, Bélgica +40");
    expect(where.full).toContain("Letónia");
    expect(where.full).toContain("Roménia");
    expect(where.full).not.toMatch(/Letônia|Romênia|Estônia/);
    const html = renderToStaticMarkup(h(WhereCell, { job: { ...j, where }, c, locale: "pt" }));
    expect(html).toContain("Áustria, Bélgica +40");
    expect(html).toContain("Ver todos (42)");
    expect(html).toContain('aria-expanded="false"');
    expect(html).not.toContain("Letónia");
  });

  it("a short region has no toggle", () => {
    const html = renderToStaticMarkup(h(WhereCell, { job: job({ where: { label: "Mundo", full: null } }), c, locale: "pt" }));
    expect(html).toBe("Mundo");
  });

  it("the label column never hyphenates", () => {
    expect(CSS).toMatch(/\.v2-cmp-table tbody th \{[^}]*hyphens: none;/);
    expect(c.v2.compareUi.rows.elig).toBe("Elegibilidade");
  });
});

import { afterEach, describe, expect, it, vi } from "vitest";
import { createElement as h, Fragment } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { List } from "./list";
import { Panel } from "./panel";
import { Row, RowIcon } from "./row";
import { Section } from "./section";
import { StatStrip } from "./stat-strip";
import { Chip } from "./chip";
import { EligibilityIcon } from "./eligibility-icon";
import { resetFrameWarnings } from "./frame";

const html = (el: Parameters<typeof renderToStaticMarkup>[0]) => renderToStaticMarkup(el);
const noop = () => {};

describe("Row element kind (APP-505)", () => {
  it("every clickable row is a plain div whose title is the stretched control (no whole-row button/link)", () => {
    for (const props of [{ onClick: noop }, { href: "/app/jobs" }]) {
      const out = html(h(Row, { title: "A", meta: ["Mercor", "há 2 dias"], trailing: "ok", ...props }));
      expect(out).toMatch(/^<div class="v2-row"[^>]*data-interactive=""[^>]*data-stretched=""/);
      expect(out).not.toMatch(/^<(button|a)\b/);
      // The control holds only the title, so its name equals its visible text (WCAG 2.5.3 Label in Name).
      expect(out).toMatch(/<(button type="button"|a) class="v2-row-hit"[^>]*><span class="v2-row-title" id="[^"]+"[^>]*>A<\/span><\/(button|a)>/);
    }
  });

  it("a row without onClick or href is static", () => {
    const out = html(h(Row, { title: "A", meta: ["m"] }));
    expect(out).toMatch(/^<div class="v2-row"/);
    expect(out).not.toContain("data-interactive");
    expect(out).not.toContain("v2-row-hit");
  });

  it("with inner controls the row is a plain div and the title is the stretched button (no nested interactive)", () => {
    for (const extra of [{ hoverActions: h("span", null, "x") }, { hasControls: true }]) {
      const out = html(h(Row, { title: "A", onClick: noop, meta: ["m"], ...extra }));
      expect(out).toMatch(/^<div class="v2-row"[^>]*data-interactive=""[^>]*data-stretched=""/);
      expect(out).not.toContain('role="button"');
      expect(out).toMatch(/<button type="button" class="v2-row-hit" aria-labelledby="[^"]+" aria-describedby="[^"]+"><span class="v2-row-title"/);
    }
  });

  it("href with inner controls stretches a link over the row", () => {
    const out = html(h(Row, { title: "A", href: "/app/jobs?job=x", hasControls: true }));
    expect(out).toMatch(/^<div class="v2-row"/);
    expect(out).toMatch(/<a class="v2-row-hit"[^>]*href="\/app\/jobs\?job=x"/);
  });

  it("joins meta items with a hidden separator; no static title= (APP-537: only when cut, set on pointer enter)", () => {
    const out = html(h(Row, { title: "Um título longo", meta: ["Mercor", null, "há 2 dias"], chevron: true }));
    expect(out).not.toContain('title="Um título longo"');
    expect(out).toContain(">Um título longo<");
    expect(out.match(/class="v2-row-mi"/g)).toHaveLength(2);
    expect(out.match(/<span class="v2-row-dot" aria-hidden="true">·<\/span>/g)).toHaveLength(2);
    expect(out).toContain('class="v2-row-meta-in"');
    expect(out).toContain("v2-row-chevron");
  });

  it("a single meta node (short or long, string, element or fragment) is plain wrapping text: no shifted box", () => {
    const long = "Uma descrição muito longa que tem de quebrar em várias linhas no telemóvel sem cortar nada no fim";
    for (const meta of ["Sem ação: linha estática", long, h("b", null, "45 US$/h"), h(Fragment, null, "a", " b"), [long, null, ""]]) {
      const out = html(h(Row, { title: "T", meta: meta as never }));
      expect(out).toMatch(/<span class="v2-row-meta v2-row-meta--single" id="[^"]+">/);
      expect(out).not.toContain("v2-row-meta-in");
      expect(out).not.toContain("v2-row-dot");
    }
    expect(html(h(Row, { title: "T", meta: "" }))).not.toContain("v2-row-meta");
  });

  it("two or more meta items keep the clip; a long item ends in an ellipsis, full text in the content (APP-537)", () => {
    const long = "Remoto em qualquer país da União Europeia, com horário flexível e pagamento semanal";
    const out = html(h(Row, { title: "T", meta: ["Mercor", long, h("b", null, "45 US$/h")] }));
    expect(out).toContain('<span class="v2-row-meta-in">');
    expect(out.match(/class="v2-row-mi"/g)).toHaveLength(3);
    expect(out).toContain(`<span class="v2-row-mi-text">${long}</span>`);
    expect(out).toContain('<span class="v2-row-mi-text"><b>45 US$/h</b></span>');
  });

  it("accessible name is the title; meta and trailing are the description (button, link, with controls)", () => {
    const cases = [
      h(Row, { title: "T", onClick: noop, meta: ["m"], trailing: "s" }),
      h(Row, { title: "T", href: "/x", meta: ["m"], trailing: "s" }),
      h(Row, { title: "T", onClick: noop, hasControls: true, meta: ["m"], trailing: "s" }),
    ];
    for (const el of cases) {
      const out = html(el);
      const tid = out.match(/class="v2-row-title" id="([^"]+)"/)![1];
      const mid = out.match(/class="v2-row-meta[^"]*" id="([^"]+)"/)![1];
      const rid = out.match(/class="v2-row-trailing" id="([^"]+)"/)![1];
      expect(out).toContain(`aria-labelledby="${tid}"`);
      expect(out).toContain(`aria-describedby="${mid} ${rid}"`);
    }
  });

  it("actionLabel is a narrow-hidden label inside the trailing group", () => {
    const out = html(h(Row, { title: "A", onClick: noop, actionLabel: "Escrever", chevron: true }));
    expect(out).toMatch(/<span class="v2-row-trailing" id="[^"]+"><span class="v2-row-action v2-hide-narrow">Escrever<\/span><\/span>/);
  });

  it("hoverActions sit in the reveal wrapper", () => {
    const out = html(h(Row, { title: "A", onClick: noop, hoverActions: h("button", { type: "button" }, "⋯") }));
    expect(out).toContain('<span class="v2-row-hover"><button type="button">⋯</button></span>');
    expect(out).not.toMatch(/<button[^>]*>(?:(?!<\/button>).)*<button/);
  });

  it("RowIcon is decorative with tone classes", () => {
    expect(html(h(RowIcon, { icon: "i", tone: "warn" }))).toBe('<span class="v2-row-icon v2-row-icon--warn" aria-hidden="true" data-slot="v2-row-icon">i</span>');
  });
});

describe("Section, StatStrip, Chip, EligibilityIcon", () => {
  it("Section labels itself with its heading and has no frame class", () => {
    const out = html(h(Section, { title: "Para fazer", id: "tasks", meta: "4", children: h("p", null, "x") }));
    expect(out).toContain('aria-labelledby="tasks-title"');
    expect(out).toContain('<h2 id="tasks-title" class="v2-heading v2-section-title">Para fazer</h2>');
    expect(out).not.toMatch(/v2-list|v2-panel/);
    expect(out).toContain('class="v2-section-meta v2-hide-narrow"');
  });

  it("StatStrip renders final values on the server, links and a progress bar", () => {
    const out = html(h(StatStrip, { items: [{ label: "Ativas", value: 6, href: "/app/applications" }, { label: "Ganhos", value: 159267, format: (n: number) => `${Math.round(n)} c`, progress: 80 }, { label: "Texto", value: "—" }] }));
    expect(out).toContain("--v2-stats-n:3");
    expect(out).toContain(">6</span>");
    expect(out).toContain(">159267 c</span>");
    expect(out).toContain('href="/app/applications"');
    expect(out).toContain('<span class="v2-stat-bar" aria-hidden="true"><i style="transform:scaleX(0.8)">');
    expect(out).not.toContain("progressbar");
    expect(out).toContain(">—</span>");
  });

  it("Chip tones and sizes", () => {
    expect(html(h(Chip, { tone: "ok", size: "sm" }, "Ativo"))).toContain('class="v2-chip v2-chip--ok v2-chip--sm"');
    expect(html(h(Chip, null, "Neutro"))).toContain('class="v2-chip"');
  });

  it("EligibilityIcon always carries its text for screen readers", () => {
    const out = html(h(EligibilityIcon, { status: "warn", label: "Confirma no anúncio" }));
    expect(out).toContain('class="v2-elig v2-elig--warn"');
    expect(out).toContain('<span class="sr-only">Confirma no anúncio</span>');
  });
});

describe("one frame level", () => {
  afterEach(() => {
    vi.restoreAllMocks();
    resetFrameWarnings();
  });

  it("warns once when a List sits inside a Panel", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    html(h(Panel, null, h(List, null, "x")));
    html(h(Panel, null, h(List, null, "y")));
    expect(warn).toHaveBeenCalledTimes(1);
    expect(warn.mock.calls[0][0]).toContain("List inside Panel");
  });

  it("does not warn for sibling frames", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    html(h("div", null, h(List, null, "a"), h(Panel, null, "b")));
    expect(warn).not.toHaveBeenCalled();
  });
});

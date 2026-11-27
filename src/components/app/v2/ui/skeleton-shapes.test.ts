import { describe, expect, it } from "vitest";
import { createElement as h } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { ChartSkeleton, FormSkeleton, PageSkeleton, PanelSkeleton, StatStripSkeleton } from "./skeleton";

const html = (el: Parameters<typeof renderToStaticMarkup>[0]) => renderToStaticMarkup(el);
const css = readFileSync(join(process.cwd(), "src/app/(app)/app-v2.css"), "utf8");

describe("APP-545 · shape-true skeletons", () => {
  it("StatStripSkeleton keeps the StatStrip frame and cell count, hidden from assistive tech", () => {
    const out = html(h(StatStripSkeleton, { count: 3, bar: true }));
    expect(out).toContain('class="v2-stats v2-skel-stats"');
    expect(out).toContain("--v2-stats-n:3");
    expect(out.match(/class="v2-stat"/g)).toHaveLength(3);
    expect(out).toContain('aria-hidden="true"');
    expect(out).toContain("v2-skel-bar");
  });

  it("ChartSkeleton renders fixed bar heights (same on server and client) and one label per bar", () => {
    const a = html(h(ChartSkeleton, { bars: 6, height: 120 }));
    expect(a).toBe(html(h(ChartSkeleton, { bars: 6, height: 120 })));
    expect(a.match(/v2-skel-chart-bar/g)).toHaveLength(6);
    expect(a).toContain("height:120px");
  });

  it("PanelSkeleton and FormSkeleton are decorative and sized like the real content", () => {
    const p = html(h(PanelSkeleton, { lines: 4, chips: 2, framed: true }));
    expect(p).toContain('class="v2-panel v2-skel-framed"');
    expect(p.match(/v2-skel-line/g)!.length).toBe(2 + 4);
    const f = html(h(FormSkeleton, { fields: 3 }));
    expect(f.match(/v2-skel-field/g)).toHaveLength(3);
    expect(f).toContain('aria-hidden="true"');
  });

  it("PageSkeleton composes header, tabs, blocks and aside; nothing focusable inside", () => {
    const out = html(h(PageSkeleton, { header: "greeting", tabs: 3, actions: true, blocks: [{ kind: "stats", count: 3 }, { kind: "rows", count: 4 }, { kind: "toolbar" }, { kind: "filters" }, { kind: "grid" }, { kind: "chart" }, { kind: "form" }, { kind: "panel" }], aside: [{ kind: "rows", count: 1 }] }));
    expect(out).toContain("v2-ph v2-ph--greeting");
    expect(out).toContain("v2-skel-tabs");
    expect(out).toContain("v2-skel-cols");
    expect(out).toContain("v2-skel-aside");
    expect(out).not.toMatch(/<(a|button|input|select|textarea)\b/);
    expect(out).not.toMatch(/tabindex/);
  });

  it("CSS: shimmer is a token animation (static with reduced motion) and the nav overlay never shifts the page", () => {
    expect(css).toMatch(/\.v2-shim \{[^}]*animation: v2-shim var\(--v2-dur-shimmer\)/);
    expect(css).toMatch(/\.v2-nav-skel \{ position: absolute; inset: 0;/);
    expect(css).toMatch(/\.v2-scope-skel \{ position: absolute; inset: 0;/);
  });
});

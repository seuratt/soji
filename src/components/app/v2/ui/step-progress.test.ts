import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { createElement as h } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { StepProgress, newlyDone, type StepProgressItem } from "./step-progress";

const words = { done: "feito", active: "a decorrer", todo: "por fazer" };
const items = (q: StepProgressItem["state"], r: StepProgressItem["state"], d: StepProgressItem["state"]): StepProgressItem[] => [
  { key: "queued", label: "Na fila", state: q },
  { key: "running", label: "A preparar", state: r },
  { key: "ready", label: "Pronto", state: d },
];

describe("StepProgress (motion M10)", () => {
  it("only steps that finish in front of the person draw their check", () => {
    expect(newlyDone({ queued: "active", running: "todo", ready: "todo" }, items("done", "active", "todo"))).toEqual(["queued"]);
    expect(newlyDone({ queued: "done", running: "active", ready: "todo" }, items("done", "active", "todo"))).toEqual([]);
    expect(newlyDone({}, items("done", "done", "done"))).toEqual([]); // first paint: whole checks, no drawing
  });

  it("marks the current step, reads each state and never draws on first paint", () => {
    const out = renderToStaticMarkup(h(StepProgress, { items: items("done", "active", "todo"), words, readyText: "Pronto" }));
    expect(out).toContain('aria-current="step"');
    expect(out).toContain("Na fila<span class=\"sr-only\"> · feito</span>");
    expect(out).toContain('data-state="todo"');
    expect(out).toContain('role="status"');
    expect(out).toContain("A preparar · a decorrer");
    expect(out).not.toContain("data-draw");
  });

  it("draws with tokens and has a still path for reduced motion", () => {
    const css = readFileSync(path.join(process.cwd(), "src/app/(app)/app-v2.css"), "utf8");
    expect(css).toMatch(/\.v2-step-check\[data-draw\] path \{ animation: v2-btn-draw var\(--v2-dur-success\)/);
    expect(css).toMatch(/--v2-dur-highlight:\s*2s/);
    const reduced = css.slice(css.indexOf("result arrives with the dialog open"));
    expect(reduced).toMatch(/\[data-v2-reveal\] :is\(\.v2-ai-block > \*, \.v2-ai-change\) \{ animation: none !important; \}/);
  });
});

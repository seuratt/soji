import { readFileSync } from "node:fs";
import path from "node:path";
import { createElement as h } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { FitScore, fitCountParts, fitScoreValue } from "./fit-score";

const CSS = readFileSync(path.join(process.cwd(), "src/app/(app)/app-v2.css"), "utf8");

describe("FitScore (APP-551)", () => {
  it("shows the number, reads the label and colours by band", () => {
    const out = renderToStaticMarkup(h(FitScore, { score: 92, text: "92 %", label: "Compatibilidade 92 %", inline: true }));
    expect(out).toContain('<span class="v2-fit-text v2-mring-num" aria-hidden="true">92 %</span>');
    // Pedro 14/12: a ring filled to the % (pathLength 100), rows show the number only.
    expect(out).toContain('stroke-dasharray="92 100"');
    expect(renderToStaticMarkup(h(FitScore, { score: 92, text: "92 %", label: "x" }))).toContain('aria-hidden="true">92</span>');
    expect(out).toContain('<span class="sr-only">Compatibilidade 92 %</span>');
    expect(out).toContain("v2-fit--top");
    expect(renderToStaticMarkup(h(FitScore, { score: 78, text: "78 %", label: "x", inline: true }))).toContain("v2-fit--high");
    expect(renderToStaticMarkup(h(FitScore, { score: 64, text: "64 %", label: "x", inline: true }))).toContain("v2-fit--mid");
  });

  it("is a row control on a row (tooltip), not inside a heading", () => {
    expect(renderToStaticMarkup(h(FitScore, { score: 90, text: "90 %", label: "x", tip: "y" }))).toContain("data-row-control");
    expect(renderToStaticMarkup(h(FitScore, { score: 90, text: "90 %", label: "x", inline: true }))).not.toContain("data-row-control");
  });

  it("clamps and rounds", () => {
    expect(fitScoreValue(105)).toBe(100);
    expect(fitScoreValue(-2)).toBe(0);
    expect(fitScoreValue(84.6)).toBe(85);
    expect(fitScoreValue(Number.NaN)).toBe(0);
  });

  it("uses tokens only, 28 px high and 12 px text", () => {
    const fit = CSS.slice(CSS.indexOf(".v2-fit {"), CSS.indexOf("}", CSS.indexOf(".v2-fit {")));
    expect(fit).toContain("height: 28px");
    expect(fit).toContain("font-size: 12px");
    for (const b of ["top", "high", "mid"]) expect(CSS).toMatch(new RegExp(`\\.v2-fit--${b} \\{ background: var\\(--v2-[a-z0-9-]+\\); color: var\\(--v2-[a-z0-9-]+\\); \\}`));
  });

  it("splits the shown text for the M9 counter, only when it starts with the number", () => {
    expect(fitCountParts("92 %", 92)).toEqual({ to: 92, suffix: " %" });
    expect(fitCountParts("92%", 92)).toEqual({ to: 92, suffix: "%" });
    expect(fitCountParts("%92", 92)).toBeNull();
    expect(fitCountParts("91 %", 92)).toBeNull();
  });
});

describe("MatchRing (Pedro 14/12)", () => {
  it("locked: blurred placeholder, never the real %", async () => {
    const { MatchRingLocked, MatchRingEmpty } = await import("./match-ring");
    const out = renderToStaticMarkup(h(MatchRingLocked, { label: "O % exato vem com o Pro" }));
    expect(out).toContain("v2-mring--locked");
    expect(out).toContain('<span class="sr-only">O % exato vem com o Pro</span>');
    expect(renderToStaticMarkup(h(MatchRingEmpty, { label: "Adiciona o CV" }))).toContain('stroke-dasharray="0 100"');
  });
});

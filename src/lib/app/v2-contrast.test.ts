import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

/**
 * APP-501: every v2 text/background pair reaches WCAG AA (4.5:1) in light and dark.
 * Values are read from src/app/(app)/app-v2.css, so the test follows the real tokens.
 * Translucent colours (the *-soft tokens in dark) are composed over the surface they sit on before measuring.
 */
const css = readFileSync(join(process.cwd(), "src/app/(app)/app-v2.css"), "utf8");

function block(selector: string): Record<string, string> {
  const start = css.indexOf(`${selector} {`);
  if (start < 0) throw new Error(`block ${selector} not found`);
  const body = css.slice(start, css.indexOf("\n}", start));
  const out: Record<string, string> = {};
  for (const m of body.matchAll(/--(v2-[\w-]+):\s*([^;]+);/g)) out[m[1]] = m[2].trim();
  return out;
}

const light = block('.soji-app[data-ui="v2"]');
const dark = { ...light, ...block('.dark .soji-app[data-ui="v2"]') };

type RGBA = [number, number, number, number];
function parse(v: string, vars: Record<string, string>): RGBA {
  const ref = v.match(/^var\(--(v2-[\w-]+)\)$/);
  if (ref) return parse(vars[ref[1]], vars);
  const hex = v.match(/^#([0-9a-f]{6})$/i);
  if (hex) return [0, 2, 4].map((i) => parseInt(hex[1].slice(i, i + 2), 16)).concat(1) as RGBA;
  const rgba = v.match(/^rgba?\(([^)]+)\)$/);
  if (rgba) {
    const [r, g, b, a = "1"] = rgba[1].split(",").map((s) => s.trim());
    return [Number(r), Number(g), Number(b), Number(a)];
  }
  throw new Error(`cannot parse colour ${v}`);
}
const over = (fg: RGBA, bg: RGBA): RGBA => [0, 1, 2].map((i) => fg[i] * fg[3] + bg[i] * (1 - fg[3])).concat(1) as RGBA;
const lum = ([r, g, b]: RGBA) =>
  [r, g, b].map((c) => (c /= 255) <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4).reduce((s, c, i) => s + c * [0.2126, 0.7152, 0.0722][i], 0);
function ratio(fg: RGBA, bg: RGBA) {
  const [a, b] = [lum(fg), lum(bg)].sort((x, y) => y - x);
  return (a + 0.05) / (b + 0.05);
}

/** [text token, background token, base surface the background is composed on (for translucent backgrounds)]. "white" = #fff text. */
const PAIRS: [string, string, string?][] = [
  ...["v2-fg", "v2-fg-2", "v2-fg-3"].flatMap((t) => ["v2-bg", "v2-surface", "v2-surface-2", "v2-surface-raised"].map((b) => [t, b] as [string, string])),
  ["v2-brand-text", "v2-surface"],
  ["v2-brand-text", "v2-bg"],
  ["v2-brand-text", "v2-brand-soft", "v2-surface"],
  ["white", "v2-brand-btn"],
  ["white", "v2-brand-btn-hover"],
  ["white", "v2-brand-btn-press"],
  ["v2-success", "v2-success-soft", "v2-surface"],
  ["v2-warn", "v2-warn-soft", "v2-surface"],
  ["v2-danger", "v2-danger-soft", "v2-surface"],
  ["v2-danger", "v2-surface"],
  ["v2-success", "v2-surface"],
  ["v2-warn", "v2-surface"],
];

function measure(vars: Record<string, string>) {
  return PAIRS.map(([t, b, base]) => {
    const baseC = parse(vars[base ?? "v2-surface"], vars);
    const bg = over(parse(vars[b], vars), baseC);
    const fg = t === "white" ? ([255, 255, 255, 1] as RGBA) : over(parse(vars[t], vars), bg);
    return { pair: `${t} / ${b}`, ratio: Math.round(ratio(fg, bg) * 100) / 100 };
  });
}

describe("v2 tokens contrast (WCAG AA 4.5:1)", () => {
  for (const [name, vars] of [["light", light], ["dark", dark]] as const) {
    it(`${name}: every text pair ≥ 4.5`, () => {
      const rows = measure(vars);
      console.table(rows);
      const failing = rows.filter((r) => r.ratio < 4.5);
      expect(failing).toEqual([]);
    });
  }
  /** Non-text contrast (WCAG 1.4.11): control borders that define the control (input, select, unchecked checkbox). */
  const UI_PAIRS: [string, string][] = [
    ["v2-border-control", "v2-surface"],
    ["v2-border-control", "v2-bg"],
  ];
  for (const [name, vars] of [["light", light], ["dark", dark]] as const) {
    it(`${name}: control borders ≥ 3:1 (APP-506)`, () => {
      const rows = UI_PAIRS.map(([t, b]) => {
        const bg = parse(vars[b], vars);
        return { pair: `${t} / ${b}`, ratio: Math.round(ratio(over(parse(vars[t], vars), bg), bg) * 100) / 100 };
      });
      console.table(rows);
      expect(rows.filter((r) => r.ratio < 3)).toEqual([]);
    });
  }
  it("defines every token in both themes", () => {
    for (const k of ["v2-bg", "v2-surface", "v2-fg-3", "v2-brand", "v2-brand-soft", "v2-scrim", "v2-r-lg", "v2-shadow-pop", "v2-s12", "v2-st-oferta", "v2-border-control"]) {
      expect(light[k], k).toBeTruthy();
      expect(dark[k], k).toBeTruthy();
    }
  });
});

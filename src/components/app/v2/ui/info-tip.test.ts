import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { CALC_COPY } from "@/lib/app/copy-calc";
import { TOOLS_V2_COPY, fillCopy } from "@/lib/app/copy-tools-v2";
import { FEE_MAX_PCT, WEEKS_PER_MONTH, afterTransfer, compareJobs, targetRate } from "@/lib/app/calc";

const read = (p: string) => readFileSync(join(process.cwd(), p), "utf8");
const css = read("src/app/(app)/app-v2.css");
const src = read("src/components/app/v2/ui/info-tip.tsx");
const field = read("src/components/app/v2/ui/field.tsx");
const calc = read("src/components/app/v2/screens/money-tools/calculator-screen.tsx");

const leaves = (o: unknown, pre = ""): [string, string][] =>
  typeof o === "string" ? [[pre, o]] : Object.entries(o as object).flatMap(([k, v]) => leaves(v, pre ? `${pre}.${k}` : k));

describe("InfoTip (04/12)", () => {
  it("is a named button with aria-expanded and an always-present screen-reader description", () => {
    expect(src).toMatch(/<button[\s\S]*type="button"[\s\S]*aria-label=\{label\}[\s\S]*aria-describedby=\{descId\}[\s\S]*aria-expanded=\{open\}/);
    expect(src).toMatch(/<span id=\{descId\} className="sr-only">/);
    expect(src).toContain('role="tooltip"');
  });
  it("never takes focus, and a press on its own button is not an outside press", () => {
    expect(src).toContain("modal={false}");
    expect(src).toMatch(/onOpenAutoFocus=\{\(e\) => e\.preventDefault\(\)\}/);
    expect(src).toMatch(/onPointerDownOutside=\{\(e\) => fromButton\(e\.target\) && e\.preventDefault\(\)\}/);
    expect(src).toContain(`e.pointerType !== "mouse"`);
    expect(src).toContain(":focus-visible");
  });
  it("stays inside a 320 px screen and uses library tokens only", () => {
    expect(src).toContain("collisionPadding={12}");
    expect(css).toMatch(/\.v2-infotip \{[^}]*max-width: min\(280px, calc\(100vw - 24px\)\);/);
    expect(css).toMatch(/\.v2-infotip \{[^}]*background: var\(--v2-toast-bg\);[^}]*color: var\(--v2-toast-fg\);/);
    expect(css).toMatch(/\.v2-infotip-btn \{[^}]*color: var\(--v2-fg-3\);/);
    expect(css).toMatch(/\.v2-infotip-btn:hover,[^{]*\{ color: var\(--v2-fg-2\); \}/);
    // 44 x 44 on phones (18 + 13 + 13; 18 + 4 + 22), 32 x 32 elsewhere; never over the label on the left.
    expect(css).toMatch(/\[data-app-w="narrow"\] \.v2-infotip-btn::before \{ inset: -13px -22px -13px -4px; \}/);
    expect(css).toMatch(/\.v2-infotip-btn::before \{ content: ""; position: absolute; inset: -7px -10px -7px -4px; \}/);
  });
  it("is hoverable (WCAG 1.4.13): the bubble takes the pointer and closing waits so the gap can be crossed", () => {
    expect(src).toMatch(/<PopoverPrimitive\.Content[\s\S]*onPointerEnter=\{hoverIn\}[\s\S]*onPointerLeave=\{hoverOut\}/);
    expect(src).toMatch(/setTimeout\(\(\) => send\("hoverOut"\), HOVER_CLOSE_MS\)/);
    expect(src).toMatch(/clearTimeout\(hoverTimer\.current\);\s*send\("hoverIn"\)/);
    expect(css).not.toMatch(/\.v2-infotip \{[^}]*pointer-events: none/);
    expect(css).not.toContain(":has(> .v2-infotip) { pointer-events: none; }");
  });
  it("sits beside the <label>, never inside it", () => {
    expect(field).toMatch(/<div className="v2-field-head">\s*\{labelEl\}\s*\{info\}/);
  });
});

describe("InfoTip copy (04/12)", () => {
  const LOCALES = ["en", "pt", "es"] as const;
  it("every calculator and tool help text exists in every language, is short and number fields have an example number", () => {
    for (const l of LOCALES) {
      const all = [...leaves(CALC_COPY[l].help), ...leaves(TOOLS_V2_COPY[l].help)].filter(([k]) => k !== "label");
      expect(all.length).toBe(17);
      for (const [k, t] of all) {
        expect(t.length, `${l}.${k}`).toBeLessThanOrEqual(240);
        // Number fields carry an example number; the two pickers (country, compare currency) explain what is counted.
        if (!["target.country", "compare.base"].includes(k)) expect(t, `${l}.${k}`).toMatch(/\d/);
        expect(t.split(/[.!?](?:\s|$)/).filter((x) => x.trim()).length, `${l}.${k}`).toBeLessThanOrEqual(4);
      }
    }
  });
  it("names the button after the field", () => {
    expect(fillCopy(CALC_COPY.pt.help.label, { label: CALC_COPY.pt.target.expenses })).toBe("O que é: Custos mensais");
    expect(fillCopy(TOOLS_V2_COPY.pt.help.label, { label: "Esperado" })).toBe("O que é: Esperado");
  });
  it("PT is European Portuguese", () => {
    const pt = [...leaves(CALC_COPY.pt.help), ...leaves(TOOLS_V2_COPY.pt.help)].map(([, t]) => t).join(" ").toLowerCase();
    for (const br of ["você", "tela", "arquivo", "cadastr", "usuário", "planilha"]) expect(pt).not.toContain(br);
  });
  it("the calculator gives a tip to every field whose meaning is not obvious", () => {
    for (const k of ["target.net", "target.currency", "target.hours", "target.vacation", "target.expenses", "target.fee", "target.country", "compare.base", "compare.rate", "compare.hours", "compare.fee", "fx.amount", "fx.fee", "fx.fixed"]) {
      expect(calc, k).toContain(`c.help.${k}`);
    }
  });
});

describe("InfoTip copy matches the maths (04/12 QA)", () => {
  const rates = { USD: 1, EUR: 0.9 };
  it("the worked examples are what lib/app/calc computes", () => {
    // "30 h a week with 4 weeks off = 1440 paid hours a year"
    expect(targetRate({ netMonthly: 2000, hoursPerWeek: 30, vacationWeeks: 4, expensesMonthly: 0, feePct: 0, country: "", currency: "EUR" }, rates)!.hoursPerYear).toBe(1440);
    // "20 h a week = about 87 h a month" (4.33 weeks per month)
    expect(WEEKS_PER_MONTH).toBeCloseTo(4.33, 2);
    expect(Math.round(20 * WEEKS_PER_MONTH)).toBe(87);
    // "20 per hour and 10 % → 18 per hour"
    expect(compareJobs([{ id: "a", label: "A", rate: 20, currency: "USD", hoursPerWeek: 20, feePct: 10 }], "USD", rates)[0]!.netHourly).toBeCloseTo(18, 6);
    // "1 % takes 10 from 1000", then the fixed fee after the %
    expect(afterTransfer(1000, "USD", "USD", rates, 1, 0).netSource).toBe(990);
    expect(afterTransfer(1000, "USD", "USD", rates, 1, 5).netSource).toBe(985);
  });
  it("the fee tips state the same cap as the inputs and the formulas", () => {
    expect(FEE_MAX_PCT).toBe(30);
    const cap: Record<string, RegExp> = { en: /Up to 30%|up to 30%/, pt: /[Aa]té 30 %/, es: /[Hh]asta el 30 %/ };
    for (const l of ["en", "pt", "es"] as const) {
      const h = CALC_COPY[l].help;
      for (const t of [h.target.fee, h.compare.fee, h.fx.fee]) expect(t).toMatch(cap[l]!);
    }
  });
  it("PT has no Brazilian forms", () => {
    const pt = [...leaves(CALC_COPY.pt.help), ...leaves(TOOLS_V2_COPY.pt.help)].map(([, t]) => t).join(" ").toLowerCase();
    for (const br of ["celular", " time ", "equipe", "ônibus", "registro", "contato"]) expect(pt).not.toContain(br);
    const gerunds = (pt.match(/\b[a-z]+(?:ando|endo|indo)\b/g) ?? []).filter((w) => !["quando", "fundo", "lindo", "bem-vindo"].includes(w));
    expect(gerunds).toEqual([]); // no gerunds ("calculando")
  });
});

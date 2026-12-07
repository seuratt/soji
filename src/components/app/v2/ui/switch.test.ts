import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { categoryDot } from "./count-filters";

const css = readFileSync(join(process.cwd(), "src/app/(app)/app-v2.css"), "utf8");
const src = readFileSync(join(process.cwd(), "src/components/app/v2/ui/switch.tsx"), "utf8");

describe("Switch (APP-532)", () => {
  it("is a Radix switch whose thumb moves with transform only", () => {
    expect(src).toContain("SwitchPrimitive.Root");
    expect(css).toMatch(/\.v2-switch\[data-state="checked"\] \.v2-switch-thumb \{ transform: translateX\(16px\); \}/);
    expect(css).toMatch(/\.v2-switch-thumb \{[^}]*transition: transform var\(--v2-dur-base\) var\(--v2-ease-spring\)/); // motion M13
  });
  it("reaches a 44 px hit area on touch screens", () => {
    // 24 px track + 2 × 10 px pseudo-element.
    expect(css).toMatch(/@media \(hover: none\) \{\s*\.soji-app\[data-ui="v2"\] \.v2-switch::after \{ inset: -10px -2px; \}/);
  });
  it("44 px on phones and tablets by shell width as well (APP-532 A QA M3)", () => {
    expect(css).toContain('.soji-app[data-ui="v2"]:is([data-app-w="narrow"], [data-app-w="compact"]) .v2-switch::after { inset: -10px -2px; }');
  });
  it("explains instead of greying out: aria-disabled + a visible reason in its description", () => {
    expect(src).toContain("aria-disabled={unavailable || undefined}");
    expect(src).toMatch(/if \(unavailable\) e\.preventDefault\(\)/);
    expect(src).toContain("const describedBy = [describedByProp, descId, reasonId]");
  });
  it("the whole setting row is one label (clicking the text toggles)", () => {
    expect(src).toContain('<label htmlFor={id} className="v2-label v2-switch-label">');
  });
});

describe("categoryDot (APP-532)", () => {
  it("maps palette keys to dot tones and falls back to slate", () => {
    expect(categoryDot("sky")).toBe("cat-sky");
    expect(categoryDot("rose")).toBe("cat-rose");
    expect(categoryDot("neon")).toBe("cat-slate");
    expect(categoryDot(null)).toBe("cat-slate");
  });
  it("every tone has a token and a rule", () => {
    for (const k of ["indigo", "sky", "emerald", "amber", "rose", "violet", "slate", "orange"]) {
      expect(css).toContain(`--v2-cat-${k}:`);
      expect(css).toContain(`.v2-sdot--cat-${k} { background: var(--v2-cat-${k}); }`);
    }
  });
});

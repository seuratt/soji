import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const css = readFileSync(join(process.cwd(), "src/app/(app)/app-v2.css"), "utf8");
const src = readFileSync(join(process.cwd(), "src/components/app/v2/ui/tip.tsx"), "utf8");

describe("Tip (APP-536)", () => {
  it("is a non-modal popover that never takes focus", () => {
    expect(src).toContain("modal={false}");
    expect(src).toMatch(/onOpenAutoFocus=\{\(e\) => e\.preventDefault\(\)\}/);
    expect(src).toMatch(/onCloseAutoFocus=\{\(e\) => e\.preventDefault\(\)\}/);
  });
  it("uses the inverse toast pair, its own layer and 44 px on narrow", () => {
    expect(css).toMatch(/\.v2-tip \{[^}]*background: var\(--v2-toast-bg\);[^}]*color: var\(--v2-toast-fg\);/);
    expect(css).toMatch(/--v2-z-tip: 70;/);
    expect(css).toMatch(/\[data-app-w="narrow"\] \.v2-tip-ok \{ min-height: 44px; \}/);
  });
  it("lets clicks through the text (only Percebi takes pointer events) and places itself (QA I2)", () => {
    expect(css).toMatch(/\.v2-tip,\s*\.soji-app\[data-ui="v2"\] \[data-radix-popper-content-wrapper\]:has\(> \.v2-tip\) \{ pointer-events: none; \}/);
    expect(css).toMatch(/\.v2-tip \.v2-tip-ok \{ pointer-events: auto; \}/);
    expect(src).toContain("pickTipPlacement");
    expect(src).toContain("TIP_AVOID_SELECTOR");
  });
});

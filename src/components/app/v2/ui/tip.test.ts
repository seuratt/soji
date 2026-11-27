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
});

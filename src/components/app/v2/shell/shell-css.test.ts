import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const CSS = readFileSync(path.join(process.cwd(), "src/app/(app)/app-v2.css"), "utf8");
const px = (name: string) => Number(CSS.match(new RegExp(`${name}:\\s*(\\d+)px`))?.[1] ?? NaN);

describe("shell bottom space on phones (APP-521)", () => {
  it("the page reserves room for the + button: bottom offset + height + a gap of at least 16 px", () => {
    const fabBottom = Number(CSS.match(/\.v2-fab \{[^}]*bottom: calc\((\d+)px/)?.[1]);
    const fabHeight = Number(CSS.match(/\.v2-fab \{[^}]*height: (\d+)px/)?.[1]);
    const clearance = px("--v2-fab-clearance");
    expect(fabBottom).toBe(84);
    expect(fabHeight).toBe(56);
    expect(clearance - fabBottom - fabHeight).toBeGreaterThanOrEqual(16);
  });

  it(".v2-page uses the clearance (plus the safe area) below 900 px", () => {
    expect(CSS).toMatch(/\.v2-page \{[^}]*padding: 20px var\(--v2-page-x\) calc\(var\(--v2-fab-clearance\) \+ env\(safe-area-inset-bottom\)\)/);
  });
});

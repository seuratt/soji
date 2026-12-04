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

describe("phone bottom bar fits at 320 px (calendar move)", () => {
  const bar = CSS.match(/\.v2-tabbar \{[^}]*\}/)?.[0] ?? "";
  const tab = CSS.match(/\.v2-tab \{[^}]*\}/)?.[0] ?? "";
  const cols = Number(bar.match(/repeat\((\d+),/)?.[1]);
  const padX = Number(bar.match(/padding: \d+px (\d+)px/)?.[1]);
  const height = Number(tab.match(/height: (\d+)px/)?.[1]);

  it("has one grid column per bottom-bar destination (Calendar is in the sidebar, not here)", async () => {
    const { TABBAR_KEYS, destinations } = await import("./nav-config");
    expect(cols).toBe(TABBAR_KEYS.length);
    expect(destinations("/app").length).toBe(cols + 1);
  });

  it("each item is at least 44 × 44 px at 320 px wide and leaves ≥ 54 px for the label (\"Candidat.\" in Inter 12/500)", () => {
    const col = (320 - 2 * padX) / cols;
    expect(col).toBeGreaterThanOrEqual(44);
    expect(height).toBeGreaterThanOrEqual(44);
    // Label room = column − 2 × 2 px span padding. "Candidat." measures 54.3 px; six columns would leave 48 px.
    expect(col - 4).toBeGreaterThanOrEqual(54.3);
    expect((320 - 2 * padX) / (cols + 1) - 4).toBeLessThan(54.3);
  });
});

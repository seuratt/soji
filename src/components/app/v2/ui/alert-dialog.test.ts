import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const css = readFileSync(join(process.cwd(), "src/app/(app)/app-v2.css"), "utf8");
const src = readFileSync(join(process.cwd(), "src/components/app/v2/ui/alert-dialog.tsx"), "utf8");

describe("AlertDialog confirm (APP-530 QA M1)", () => {
  it("ignores a second click while onConfirm runs", () => {
    expect(src).toMatch(/if \(inFlight\.current \|\| confirmDisabledReason\) return;\s*inFlight\.current = true;/);
    expect(src).toMatch(/finally \{\s*inFlight\.current = false;/);
  });
});

describe("AlertDialog has no stacking escape hatch (APP-532 D)", () => {
  it("the migration-only `stacked` option and its token are gone with the CV editor bridge", () => {
    expect(src).not.toMatch(/stacked/);
    expect(css).not.toMatch(/--v2-z-stacked|v2-alert--stacked|v2-scrim--stacked/);
  });
});

describe("AlertDialog body and unavailable action (APP-532)", () => {
  it("renders extra content between the sentence and the buttons", () => {
    expect(src).toContain('{children != null && <div className="v2-alert-body">{children}</div>}');
  });
  it("never confirms while a reason is set, and shows the reason under the action", () => {
    expect(src).toContain("disabledReason={confirmDisabledReason}");
    expect(src).toContain('reasonPlacement="below"');
  });
});

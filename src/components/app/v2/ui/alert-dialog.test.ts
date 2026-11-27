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

describe("AlertDialog stacked (APP-530, migration bridges)", () => {
  it("puts the scrim and the dialog above a v1 modal (shadcn z-50)", () => {
    const z = Number(/--v2-z-stacked:\s*(\d+)/.exec(css)?.[1]);
    expect(z).toBeGreaterThan(50);
    expect(css).toMatch(/\.v2-scrim\.v2-scrim--stacked\s*\{\s*z-index:\s*var\(--v2-z-stacked\)/);
    expect(css).toMatch(/\.v2-dialog\.v2-alert--stacked\s*\{\s*z-index:\s*calc\(var\(--v2-z-stacked\) \+ 1\)/);
    // Still under the toasts, so an Undo stays clickable.
    expect(z + 1).toBeLessThan(Number(/--v2-z-toast:\s*(\d+)/.exec(css)?.[1]));
  });
  it("only adds the classes when asked", () => {
    expect(src).toContain('cn("v2-scrim", stacked && "v2-scrim--stacked")');
    expect(src).toContain('cn("v2-dialog v2-alert", stacked && "v2-alert--stacked")');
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

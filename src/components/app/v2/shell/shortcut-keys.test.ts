import { describe, expect, it } from "vitest";
import { GO_WINDOW_MS, readKey } from "./shortcut-keys";

const k = (key: string, mod: Partial<{ metaKey: boolean; ctrlKey: boolean; altKey: boolean }> = {}) => ({ key, metaKey: false, ctrlKey: false, altKey: false, ...mod });

describe("v3 shortcut keys", () => {
  it("G then a letter goes to a destination, only inside the window", () => {
    expect(readKey(k("g"), null, 0)).toEqual({ kind: "armed" });
    expect(readKey(k("v"), 1000, 1500)).toEqual({ kind: "go", to: "jobs" });
    expect(readKey(k("V"), 1000, 1500)).toEqual({ kind: "go", to: "jobs" });
    expect(readKey(k("v"), 0, GO_WINDOW_MS + 1)).toBeNull();
    expect(readKey(k("v"), null, 0)).toBeNull();
  });
  it("?, / and [ have their own action; modifiers never count", () => {
    expect(readKey(k("?"), null, 0)).toEqual({ kind: "shortcuts" });
    expect(readKey(k("/"), null, 0)).toEqual({ kind: "search" });
    expect(readKey(k("["), null, 0)).toEqual({ kind: "panel" });
    expect(readKey(k("g", { metaKey: true }), null, 0)).toBeNull();
    expect(readKey(k("k", { ctrlKey: true }), null, 0)).toBeNull();
  });
});

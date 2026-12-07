import { afterEach, describe, expect, it, vi } from "vitest";
import { markEntered } from "./shared-title";

/** A sheet stand-in (no DOM in the unit run) and a MutationObserver whose callback the test fires by hand. */
function fakeSheet() {
  const attrs = new Map<string, string>([["data-state", "open"]]);
  return {
    attrs,
    isConnected: true,
    setAttribute: (k: string, v: string) => void attrs.set(k, v),
    getAttribute: (k: string) => attrs.get(k) ?? null,
    removeAttribute: (k: string) => void attrs.delete(k),
  };
}
let fire: (() => void) | null = null;
let disconnected = false;
class FakeObserver {
  constructor(cb: () => void) {
    fire = cb;
  }
  observe() {}
  disconnect() {
    disconnected = true;
  }
}

describe("markEntered (motion M2)", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    fire = null;
    disconnected = false;
  });

  it("keeps the mark while open and removes it as soon as the sheet starts closing", () => {
    vi.stubGlobal("MutationObserver", FakeObserver);
    const sheet = fakeSheet();
    markEntered(sheet as unknown as HTMLElement);
    expect(sheet.attrs.has("data-v2-entered")).toBe(true);
    fire!(); // some other attribute change while open
    expect(sheet.attrs.has("data-v2-entered")).toBe(true);
    sheet.attrs.set("data-state", "closed");
    fire!();
    expect(sheet.attrs.has("data-v2-entered")).toBe(false);
    expect(disconnected).toBe(true);
    // reopened during the exit (same element): no mark, so it slides in
    sheet.attrs.set("data-state", "open");
    expect(sheet.attrs.has("data-v2-entered")).toBe(false);
  });
});

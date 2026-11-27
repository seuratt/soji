import { describe, expect, it } from "vitest";
import { shouldHoldLink } from "./use-unsaved-guard";

const click = { button: 0, metaKey: false, ctrlKey: false, shiftKey: false, altKey: false, defaultPrevented: false };
const here = "http://localhost:3040/pt/app/settings";

describe("shouldHoldLink (APP-532 A QA M2)", () => {
  it("holds a plain click to another in-app page", () => {
    expect(shouldHoldLink({ href: "/pt/app/jobs" }, click, here)).toBe(true);
  });
  it("lets new tabs, downloads, modifiers and other origins through", () => {
    expect(shouldHoldLink({ href: "/pt/app/jobs", target: "_blank" }, click, here)).toBe(false);
    expect(shouldHoldLink({ href: "/pt/app/settings/export", download: true }, click, here)).toBe(false);
    expect(shouldHoldLink({ href: "/pt/app/jobs" }, { ...click, metaKey: true }, here)).toBe(false);
    expect(shouldHoldLink({ href: "https://example.com/" }, click, here)).toBe(false);
  });
  it("does not hold a same-page anchor", () => {
    expect(shouldHoldLink({ href: "/pt/app/settings#dados" }, click, here)).toBe(false);
  });
});

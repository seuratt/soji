import { describe, expect, it } from "vitest";
import { signupSrc } from "./signup-src";

describe("signupSrc", () => {
  it("keeps short slugs, lower-cased", () => {
    expect(signupSrc("apply")).toBe("apply");
    expect(signupSrc(" Announce ")).toBe("announce");
    expect(signupSrc("pro_v3-card")).toBe("pro_v3-card");
  });
  it("drops anything else", () => {
    for (const v of [undefined, null, 5, "", "a b", "x".repeat(25), "<script>", "../x", "-x"]) expect(signupSrc(v)).toBeNull();
  });
});

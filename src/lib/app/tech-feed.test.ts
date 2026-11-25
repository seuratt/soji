import { describe, expect, it } from "vitest";
import { techLocation, techRowSlug, parseTechRowSlug } from "./tech-feed";

describe("Tech & Startups rows in the App jobs list", () => {
  it("turns the stored countries into the location text the shared rules read", () => {
    expect(techLocation(["worldwide"])).toBe("Worldwide");
    expect(techLocation(["PT", "ES"])).toBe("Portugal, Spain");
    expect(techLocation([])).toBe("");
  });
  it("namespaces the row slug so it never collides with a SOJI job, and reads it back", () => {
    expect(techRowSlug("acme-backend-engineer")).toBe("tech:acme-backend-engineer");
    expect(parseTechRowSlug("tech:acme-backend-engineer")).toBe("acme-backend-engineer");
    expect(parseTechRowSlug("mercor-qa-evaluator")).toBe(null);
    expect(parseTechRowSlug("tech:../x")).toBe(null);
  });
});

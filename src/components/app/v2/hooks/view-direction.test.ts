import { describe, expect, it } from "vitest";
import { viewDirection } from "./view-direction";

describe("viewDirection (motion M1)", () => {
  it("deeper is forward, back up is back, siblings have no direction", () => {
    expect(viewDirection("/pt/app/money", "/pt/app/money/report")).toBe("fwd");
    expect(viewDirection("/pt/app/money/report", "/pt/app/money")).toBe("back");
    expect(viewDirection("/pt/app/jobs", "/pt/app/applications")).toBe("none");
    expect(viewDirection("/pt/app/jobs", "/pt/app/money/report")).toBe("none");
    expect(viewDirection(null, "/pt/app")).toBe("none");
    expect(viewDirection("/pt/app", "/pt/app")).toBe("none");
  });
});

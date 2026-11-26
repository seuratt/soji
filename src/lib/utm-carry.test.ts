import { describe, expect, it } from "vitest";
import { carryUtm } from "./utm-carry";

describe("carryUtm", () => {
  it("keeps every utm parameter of the requested app link", () => {
    expect(carryUtm("/pro", "/app?utm_source=newsletter&utm_medium=email&utm_campaign=carta-01&utm_content=app-cta")).toBe(
      "/pro?utm_source=newsletter&utm_medium=email&utm_campaign=carta-01&utm_content=app-cta",
    );
    expect(carryUtm("/pt/pro", "/pt/app/?utm_medium=email#x")).toBe("/pt/pro?utm_medium=email");
  });
  it("drops other parameters and leaves untagged links alone", () => {
    expect(carryUtm("/pro", "/app?next=/evil&utm_content=all-jobs")).toBe("/pro?utm_content=all-jobs");
    expect(carryUtm("/pro", "/app")).toBe("/pro");
    expect(carryUtm("/pro", null)).toBe("/pro");
  });
});

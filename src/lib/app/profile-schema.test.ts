import { describe, expect, it } from "vitest";
import { experienceSchema, linksSchema, profileSchema, targetRolesSchema } from "./profile-schema";

describe("profile schemas", () => {
  it("accepts http(s) links and rejects anything else", () => {
    expect(linksSchema.safeParse([{ type: "linkedin", url: "https://www.linkedin.com/in/ana" }]).success).toBe(true);
    for (const url of ["javascript:alert(1)", "ftp://x.y", "not a url", "data:text/html,hi"]) {
      expect(linksSchema.safeParse([{ type: "other", url }]).success).toBe(false);
    }
  });
  it("allows at most 5 known, distinct target roles", () => {
    expect(targetRolesSchema.safeParse(["annotation", "rlhf"]).success).toBe(true);
    expect(targetRolesSchema.safeParse(["rlhf", "rlhf"]).success).toBe(false);
    expect(targetRolesSchema.safeParse(["not-a-role"]).success).toBe(false);
    expect(targetRolesSchema.safeParse(["annotation", "rlhf", "domain_expert", "language", "writing_review", "data_qa"]).success).toBe(false);
  });
  it("normalises country codes and bounds numbers", () => {
    const ok = profileSchema.parse({ country: "pt", minHourlyUsd: 20, hoursPerWeek: 20 });
    expect(ok.country).toBe("PT");
    expect(profileSchema.safeParse({ hoursPerWeek: 0 }).success).toBe(false);
    expect(profileSchema.safeParse({ minHourlyUsd: -1 }).success).toBe(false);
  });
  it("needs YYYY-MM dates on experience", () => {
    expect(experienceSchema.safeParse({ title: "AI trainer", startDate: "2025-03" }).success).toBe(true);
    expect(experienceSchema.safeParse({ title: "AI trainer", startDate: "2025-13" }).success).toBe(false);
    expect(experienceSchema.safeParse({ title: "" }).success).toBe(false);
  });
});

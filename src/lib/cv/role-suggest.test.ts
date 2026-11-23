import { describe, expect, it } from "vitest";
import { suggestRoles } from "./role-suggest";
import { ROLE_TYPES } from "./constants";

describe("suggestRoles", () => {
  const text = "Product Designer with Figma and a design system. Built prototypes and wireframes. Also wrote React and TypeScript for the frontend. Managed the project as scrum coordinator.";
  it("suggests the roles the CV points at, strongest first, without repeating the chosen ones", () => {
    const s = suggestRoles(text, ["design"], ROLE_TYPES);
    expect(s).not.toContain("design");
    expect(s[0]).toBe("software_it");
    expect(s).toContain("operations");
  });
  it("needs two different words and stays inside the roles allowed for the goal", () => {
    expect(suggestRoles("I like marketing.", [], ROLE_TYPES)).toEqual([]);
    expect(suggestRoles(text, [], ["annotation", "rlhf"])).toEqual([]);
    expect(suggestRoles(null, [], ROLE_TYPES)).toEqual([]);
  });
});

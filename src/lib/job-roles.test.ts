import { describe, expect, it } from "vitest";
import { ROLE_BY_SLUG, matchesRole } from "./job-roles";

describe("virtual assistant hub (S1)", () => {
  const va = ROLE_BY_SLUG.get("virtual-assistant")!;

  it("takes assistant, admin support and remote customer support titles", () => {
    for (const title of [
      "Virtual Assistant",
      "Executive Assistant to the CEO",
      "Administrative Support Specialist",
      "Telecommunications Customer Support Specialist",
      "Airline Customer Service Specialist",
      "Customer Experience (CX) Specialist",
      "Data Entry Clerk",
      "Receptionist (Bilingual)",
    ]) {
      expect(matchesRole(va, title), title).toBe(true);
    }
  });

  it("leaves research and evaluator roles that only mention customers or support", () => {
    for (const title of ["User & Customer Research / Feedback Synthesis Evaluator", "Finance Operations & Audit Support Evaluator", "Software Engineer"]) {
      expect(matchesRole(va, title), title).toBe(false);
    }
  });

  it("links the hub to its guide and has a search-intent headline in every language", () => {
    expect(va.guide).toBe("virtual-assistant-jobs-where-to-find-and-how-to-land-one-1");
    expect(va.headline?.en).toBe("Remote Virtual Assistant & Customer Support Jobs");
    expect(va.intro.en).toContain("mostly AI-training and evaluation roles that use customer-support and admin experience");
    for (const l of ["pt", "es", "fr", "de", "it", "hi"] as const) {
      expect(va.headline?.[l], l).toBeTruthy();
      expect(va.headline?.[l], l).not.toMatch(/hora|heure|Stunde|ore|घंटे/); // "(Paid Hourly)" is added only from the data
    }
  });
});

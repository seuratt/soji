import { describe, expect, it } from "vitest";
import { ROLE_BY_SLUG, matchesRole } from "./job-roles";

describe("virtual assistant hub (S1)", () => {
  const va = ROLE_BY_SLUG.get("virtual-assistant")!;

  it("takes only genuine assistant and admin titles", () => {
    for (const title of [
      "Virtual Assistant",
      "Executive Assistant to the CEO",
      "Administrative Assistant",
      "Admin Support Specialist",
      "Administrative Support Specialist",
      "Data Entry Clerk",
      "Receptionist (Bilingual)",
    ]) {
      expect(matchesRole(va, title), title).toBe(true);
    }
  });

  it("leaves customer support (its own hub) and roles that only mention customers or support", () => {
    for (const title of [
      "Telecommunications Customer Support Specialist",
      "Airline Customer Service Specialist",
      "Customer Experience (CX) Specialist",
      "Customer Support & Success Domain Expert",
      "User & Customer Research / Feedback Synthesis Evaluator",
      "Finance Operations & Audit Support Evaluator",
      "Software Engineer",
    ]) {
      expect(matchesRole(va, title), title).toBe(false);
    }
  });

  it("links the hub to its guide and has a search-intent headline in every language", () => {
    expect(va.guide).toBe("virtual-assistant-jobs-where-to-find-and-how-to-land-one-1");
    expect(va.headline?.en).toBe("Remote Virtual Assistant Jobs");
    for (const l of ["pt", "es", "fr", "de", "it", "hi"] as const) {
      expect(va.headline?.[l], l).toBeTruthy();
      expect(va.headline?.[l], l).not.toMatch(/hora|heure|Stunde|ore|घंटे/); // "(Paid Hourly)" is added only from the data
    }
  });
});

describe("role intros", () => {
  it("never claim hourly pay on their own (the page adds it only when every role shows hourly USD pay)", async () => {
    const { JOB_ROLES } = await import("./job-roles");
    const hourly = /paid by the hour|paid per hour|pagas à hora|pagados por hora|payées à l'heure|stundenweise bezahlt|pagate a ore|pagati a ore|घंटे के हिसाब से भुगतान/;
    for (const r of JOB_ROLES) for (const [l, text] of Object.entries(r.intro)) expect(text, `${r.slug}/${l}`).not.toMatch(hourly);
  });
});

import { describe, expect, it } from "vitest";
import { JOB_ROLES, ROLE_BY_SLUG, matchesRole } from "./job-roles";
import { isHubTechJob } from "./ai-hub-tech";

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

describe("AI training hubs (SEO-25)", () => {
  const hub = (slug: string) => JOB_ROLES.find((r) => r.slug === slug)!;
  it("has the 8 new hubs with a searched form in all 7 languages", () => {
    for (const slug of ["nurses", "ai-tutor", "rlhf", "teachers", "biology", "chemistry", "dental", "architecture"]) {
      const r = hub(slug);
      expect(r.aiHub, slug).toBeTruthy();
      for (const l of ["en", "pt", "es", "fr", "de", "it", "hi"] as const) {
        expect(r.aiHub!.form[l].length, `${slug} ${l}`).toBeGreaterThan(3);
        expect(r.intro[l].length, `${slug} ${l}`).toBeGreaterThan(20);
      }
    }
    expect(hub("nurses").aiHub!.form.en).toBe("AI jobs for nurses");
    expect(hub("teachers").aiHub!.form.en).toBe("AI trainer jobs for teachers");
    expect(hub("rlhf").aiHub!.form.en).toBe("RLHF jobs");
  });
  it("AI hubs read title and summary; field hubs only the title", () => {
    expect(matchesRole(hub("nurses"), "Medical Expert", "Registered nurses review clinical answers")).toBe(true);
    expect(matchesRole(hub("rlhf"), "Generalist", "Rank model answers by preference")).toBe(true);
    expect(matchesRole(hub("developer"), "Expert", "software engineer wanted")).toBe(false);
  });
  it("dental and architecture rules avoid the obvious false positives", () => {
    expect(matchesRole(hub("dental"), "Dentist - AI Training")).toBe(true);
    expect(matchesRole(hub("dental"), "Dental Hygienist")).toBe(true);
    for (const t of ["Student Success Manager", "Vice President, Sales", "Independent Contractor"]) expect(matchesRole(hub("dental"), t), t).toBe(false);
    expect(matchesRole(hub("architecture"), "Architect - Freelance AI Trainer")).toBe(true);
    expect(matchesRole(hub("architecture"), "Licensed Architecture Expert")).toBe(true);
    for (const t of ["Software Architect", "Solutions Architect", "Senior Cloud Architect", "Data Architect"]) expect(matchesRole(hub("architecture"), t), t).toBe(false);
  });
  it("a Tech role joins an AI hub only when it is AI training work", () => {
    expect(isHubTechJob(hub("nurses"), { title: "Registered Nurse - Freelance AI Trainer Project", summary: "" })).toBe(true);
    expect(isHubTechJob(hub("nurses"), { title: "Registered Nurses - AI Training", summary: "" })).toBe(true);
    expect(isHubTechJob(hub("nurses"), { title: "Telehealth Family Nurse Practitioner", summary: "See patients by video." })).toBe(false);
    expect(isHubTechJob(hub("teachers"), { title: "Remote Math Teacher", summary: "Teach children online." })).toBe(false);
    expect(isHubTechJob(hub("chemistry"), { title: "Chemistry - Graduates - AI Training", summary: "" })).toBe(true);
  });
});

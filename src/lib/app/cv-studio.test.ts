import { describe, expect, it } from "vitest";
import { cvDocSchema } from "@/lib/app/cv-doc";
import { blankRole, sectionOfField, sectionOfRule, studioInput, studioStateFrom, validateStudio } from "./cv-studio";
import type { CvDoc } from "@/lib/cv/render";

const doc: CvDoc = {
  headline: "AI Training & Evaluation Expert",
  summary: "Designer who evaluates AI output.",
  experience: [{ company: "Acme", title: "Designer", start: "2022-01", end: "Present", location: "Lisbon", bullets: ["Led the redesign", "Cut churn 12%"] }],
  education: [{ institution: "ULisboa", degree: "BA Design", year: "2018" }],
  skills: ["Figma", "Python"],
  languages: [{ language: "English", level: "C1" }],
  certifications: ["Google UX"],
  links: ["https://example.test"],
};
const v = { label: "Main", doc, template: "modern", sectionOrder: ["skills"], contact: null };

describe("CV Studio state (Pedro 14/12: edit everything)", () => {
  it("round-trips a document unchanged, contact from the account when the CV has none", () => {
    const s = studioStateFrom(v, { name: "Ana", email: "ana@example.test" });
    const out = studioInput(s);
    expect(out.doc).toEqual(doc);
    expect(out.contact).toEqual({ name: "Ana", email: "ana@example.test" });
    expect(out.template).toBe("modern");
    expect(out.sectionOrder[0]).toBe("skills");
    expect(cvDocSchema.safeParse(out.doc).success).toBe(true);
  });

  it("keeps the CV's own contact block over the account's", () => {
    const s = studioStateFrom({ ...v, contact: { name: "Ana P.", phone: "+351 900" } }, { name: "Ana", email: "a@example.test" });
    expect(studioInput(s).contact).toEqual({ name: "Ana P.", phone: "+351 900" });
  });

  it("lets the person change facts (company, title, dates) and add a role; empty rows are dropped", () => {
    const s = studioStateFrom(v, {});
    s.roles[0]!.company = "Acme Corp";
    s.roles[0]!.start = "2021-06";
    const r = blankRole();
    r.title = "Freelance";
    s.roles.unshift(r, blankRole());
    const out = studioInput(s);
    expect(out.doc.experience.map((e) => e.company)).toEqual(["", "Acme Corp"]);
    expect(out.doc.experience[0]!.title).toBe("Freelance");
    expect(out.doc.experience[0]!.bullets).toEqual([]);
    expect(out.doc.experience[1]!.start).toBe("2021-06");
  });

  it("validates with the schema's limits and points at the right section", () => {
    const s = studioStateFrom(v, {});
    s.label = " ";
    s.contact.email = "nope";
    s.roles[0]!.company = "x".repeat(121);
    s.education[0]!.degree = "y".repeat(141);
    const e = validateStudio(s);
    expect(e["cv-label"]).toEqual({ key: "required" });
    expect(e["cv-email"]).toEqual({ key: "email" });
    expect(e["cv-role-0-company"]).toEqual({ key: "tooLong", n: 120 });
    expect(e["cv-edu-0-degree"]).toEqual({ key: "tooLong", n: 140 });
    expect(sectionOfField("cv-role-0-company")).toBe("experience");
    expect(sectionOfField("cv-edu-0-degree")).toBe("education");
    expect(sectionOfField("cv-email")).toBe("personal");
    expect(sectionOfField("cv-link-2")).toBe("links");
  });

  it("maps checker findings to the section where they are fixed", () => {
    expect(sectionOfRule("R-C01:phone")).toBe("personal");
    expect(sectionOfRule("R-C06")).toBe("links");
    expect(sectionOfRule("R-D01")).toBe("experience");
    expect(sectionOfRule("R-B04")).toBe("summary");
    expect(sectionOfRule("R-E04")).toBe("languages");
  });
});

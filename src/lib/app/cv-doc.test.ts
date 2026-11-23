import { describe, expect, it } from "vitest";
import { unzipSync, strFromU8 } from "fflate";
import { buildDocx, cvDocSchema, profileToDoc, sameFacts } from "./cv-doc";

const profile = {
  headline: "AI response rater",
  summary: "Rates & reviews <model> answers.",
  experiences: [{ title: "Rater", company: "Example", startDate: "2024-01", endDate: null, current: true, bullets: ["Rated 3,000 tasks"] }],
  education: [{ school: "Univ", degree: "BA", endDate: "2020-06" }],
  skills: [{ name: "Annotation" }],
  languages: [{ code: "pt", level: "native" }, { code: "en", level: "C1" }],
  certificates: [{ name: "SOJI Academy certificate", issuer: "SOJI Academy" }],
  links: [{ url: "https://linkedin.com/in/x" }],
};
const labels = { experience: "Experience", education: "Education", skills: "Skills", languages: "Languages", certifications: "Certificates", links: "Links" };

describe("profileToDoc", () => {
  it("builds a valid CvDoc from the profile only", () => {
    const doc = profileToDoc(profile, "Present", (c) => ({ pt: "Portuguese", en: "English" })[c] ?? c, "Native");
    expect(cvDocSchema.safeParse(doc).success).toBe(true);
    expect(doc.experience[0]).toMatchObject({ title: "Rater", company: "Example", start: "2024-01", end: "Present", bullets: ["Rated 3,000 tasks"] });
    expect(doc.education[0]).toEqual({ institution: "Univ", degree: "BA", year: "2020" });
    expect(doc.languages).toEqual([{ language: "Portuguese", level: "Native" }, { language: "English", level: "C1" }]);
  });
});

describe("buildDocx", () => {
  it("is a zip with the three required parts and escaped text", () => {
    const doc = profileToDoc(profile, "Present", (c) => c, "Native");
    const files = unzipSync(buildDocx(doc, { name: "Ana Example", email: "ana@example.test" }, labels));
    expect(Object.keys(files).sort()).toEqual(["[Content_Types].xml", "_rels/.rels", "word/document.xml"]);
    const xml = strFromU8(files["word/document.xml"]!);
    expect(xml).toContain("Ana Example");
    expect(xml).toContain("Rates &amp; reviews &lt;model&gt; answers.");
    expect(xml).toContain("• Rated 3,000 tasks");
    expect(xml).toContain("EXPERIENCE");
  });
});

describe("sameFacts (editor may reword and reorder only)", () => {
  const two = { ...profileToDoc(profile, "Present", (c) => c, "Native") };
  const doc = { ...two, experience: [...two.experience, { company: "Acme", title: "Translator", start: "2020-01", end: "2022-01", bullets: ["x"] }] };
  it("allows reordering roles and changing bullets/skills/summary", () => {
    expect(sameFacts(doc, { ...doc, summary: "new", skills: ["B", "A"], experience: [{ ...doc.experience[1]!, bullets: ["y", "z"] }, doc.experience[0]!] })).toBe(true);
  });
  it("rejects a changed title, employer, date or education", () => {
    expect(sameFacts(doc, { ...doc, experience: [{ ...doc.experience[0]!, title: "Senior Rater" }, doc.experience[1]!] })).toBe(false);
    expect(sameFacts(doc, { ...doc, experience: [doc.experience[0]!] })).toBe(false);
    expect(sameFacts(doc, { ...doc, education: [] })).toBe(false);
  });
});

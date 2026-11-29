import { describe, expect, it } from "vitest";
import { cleanMetaText, cleanSummary, clipWords, joinMeta, META_MAX, roleMetaDescription } from "./job-meta";
import { placeOnly } from "./tech-jobs/text";

describe("joinMeta / cleanMetaText", () => {
  it("drops the full stop before the next part", () => {
    expect(joinMeta(["Review answers from experts working on their own.", "Remote", "$60–180/hr."])).toBe("Review answers from experts working on their own, Remote, $60–180/hr.");
    expect(joinMeta(["One.", null, "", "Two."])).toBe("One, Two.");
    expect(joinMeta([])).toBe("");
  });
  it("repairs text that already has '., ' or '. ,' inside", () => {
    expect(cleanMetaText("…on their own., Remote, $60-180/hr.")).toBe("…on their own, Remote, $60-180/hr.");
    expect(cleanMetaText("Grade answers . , Remote")).toBe("Grade answers, Remote");
    expect(cleanMetaText("Work in the U.S., Canada and more.")).toBe("Work in the U.S., Canada and more.");
    expect(cleanMetaText("Plain text.\n\nSecond line.")).toBe("Plain text. Second line.");
  });
});

describe("clipWords", () => {
  it("keeps short text and cuts long text on a word", () => {
    expect(clipWords("Short.")).toBe("Short.");
    const long = "word ".repeat(60).trim();
    const out = clipWords(long);
    expect(out.length).toBeLessThanOrEqual(META_MAX);
    expect(out.endsWith("word…")).toBe(true);
  });
});

describe("cleanSummary", () => {
  it("removes leading headings and line breaks", () => {
    expect(cleanSummary("About the Role\n\nWe are hiring a nurse to care for patients.")).toBe("We are hiring a nurse to care for patients.");
    expect(cleanSummary("Job Description: About us — We build tools.")).toBe("We build tools.");
    expect(cleanSummary("Overview\nYour role is to lead…")).toBe("Your role is to lead");
    expect(cleanSummary("About Acme: we make rockets.")).toBe("About Acme: we make rockets.");
  });
});

describe("roleMetaDescription", () => {
  it("builds '{title} at {company} — {place} ({mode}). {summary}' within the limit", () => {
    const d = roleMetaDescription({ title: "Senior Engineer", company: "Acme", place: "Canada", mode: "Remote", summary: "About the Role\n\nYou will build the payments platform used by millions of people across many countries every single day of the week." }, "en");
    expect(d.startsWith("Senior Engineer at Acme — Canada (Remote). You will build")).toBe(true);
    expect(d.length).toBeLessThanOrEqual(META_MAX);
    expect(d).not.toMatch(/About the Role|\n/);
  });
  it("short summaries stay whole; a missing place shows the mode only", () => {
    expect(roleMetaDescription({ title: "Nurse", company: "Care", place: "", mode: "On-site", summary: "Night shifts." }, "en")).toBe("Nurse at Care — On-site. Night shifts.");
    expect(roleMetaDescription({ title: "Nurse", company: "Care", place: "Berlin", mode: "Híbrido", summary: "" }, "pt")).toBe("Nurse em Care — Berlin (Híbrido).");
  });
  it("a Tech location keeps only the place", () => {
    expect(placeOnly("Remote - Canada")).toBe("Canada");
    expect(placeOnly("Remote")).toBe("Global");
  });
});

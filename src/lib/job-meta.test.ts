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

describe("QA D1 fixes (F-4, F-5)", () => {
  it("F-4: never cuts the start of a real sentence (the 15 distinct Worldwide summaries, 25 roles, that lost their subject)", () => {
    const real = [
      "Overview of the role Join Medstreaming, a Harris Computer company, as a driven and strateg",
      "Summary of Responsibilities: - A/R Collection responsibilities - Responsible for Accounts ",
      "Summary of Responsibilities: - Perform the role of the Lead Statistical Programmer. - Plan",
      "Summary of Responsibilities: - Site management responsibility for clinical studies accordi",
      "Summary of Responsibilities: - Support the day-to-day operations of assigned activities wi",
      "The Role and Impact As a Partner Marketing Manager, you will lead and drive impactful co-m",
      "The position includes, but is not limited to, the following essential job duties, responsi",
      "The position reports to the Director, L&M Services, APAC and is a key contributing member ",
      "The role is responsible for leading the strategy, development, and execution of our enterp",
      "The role of a Cardiac PET Account Manager CPAM at GE HealthCare (GEHC) involves driving th",
      "The role of a Clinical Education Specialist is primarily to deliver and co-ordinate traini",
      "The role of a Laboratory Assistant I has the ability to receive specimens with an ability ",
      "The role of the Consolidation Accountant is to assist with the production of accurate US G",
      "The role of the Senior Inside Sales Representative (ISR). Primarily by partnering with and",
      "The role will focus on researching and outreaching to government and non-government entiti",
    ];
    for (const t of real) expect(cleanSummary(t)).toBe(t.trim());
  });
  it("F-4: still removes true headings: a short first line, or a heading with a separator, or 'About the …' before a capital", () => {
    expect(cleanSummary("About the Role\n\nWe are hiring a nurse.")).toBe("We are hiring a nurse.");
    expect(cleanSummary("Job Description\nOverview\nYou will lead the team.")).toBe("You will lead the team.");
    expect(cleanSummary("About the Role: We're hiring a software engineer.")).toBe("We're hiring a software engineer.");
    expect(cleanSummary("The role: lead the data team.")).toBe("lead the data team.");
    expect(cleanSummary("About the role We build tools.")).toBe("We build tools.");
    expect(cleanSummary("About the company was founded in 1990.")).toBe("About the company was founded in 1990.");
  });
  it("F-5: keeps abbreviation dots and the French space before ':' and ';'", () => {
    expect(cleanMetaText("Le poste : vous serez ; etc., e.g., Inc., x")).toBe("Le poste : vous serez ; etc., e.g., Inc., x");
    expect(cleanMetaText("…on their own., Remote")).toBe("…on their own, Remote");
  });
});

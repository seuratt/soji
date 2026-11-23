import type { CvDoc } from "@/lib/cv/render";

/**
 * The labelled example on /pro (council 2026-11-16, owner chose "illustrative example, clearly labelled").
 * The person is invented; the job is a real Mercor ad listed on SOJI on 2026-11-16. The tailored CV and message follow the
 * runner rules (soji-app-agent/prompt.md) and example.test.ts passes them through validateRunnerResult, the same check that
 * guards every real Market Match: same employers, titles and dates as the base CV.
 * CV and message stay in English on every page language: the ad is in English.
 */
export const PRO_EXAMPLE = {
  job: { ref: "mercor-spreadsheet-qa-workbook-maintenance-evaluator", title: "Spreadsheet QA & Workbook Maintenance Evaluator", company: "Mercor", location: "Worldwide", seen: "2026-11-16" },
  base: {
    headline: "Operations analyst",
    summary: "Operations analyst with 6 years of experience in finance and operations reporting. I build and maintain Excel and Google Sheets models used by managers every week.",
    experience: [
      {
        company: "Northwind Logistics",
        title: "Operations Analyst",
        start: "2021",
        end: "Present",
        bullets: ["Built Google Sheets dashboards for delivery times", "Maintained the weekly operations workbook used by 12 managers", "Wrote the team's spreadsheet guide", "Checked formulas and data before each monthly report"],
      },
      {
        company: "Brightline Accounting",
        title: "Junior Financial Analyst",
        start: "2018",
        end: "2021",
        bullets: ["Prepared monthly reconciliations in Excel", "Presented results to clients in PowerPoint", "Found and corrected errors in client workbooks"],
      },
    ],
    education: [{ institution: "University of Leeds", degree: "BSc Accounting and Finance", year: "2018" }],
    skills: ["Excel", "Google Sheets", "PowerPoint", "Pivot tables", "Data validation", "Documentation"],
    languages: [{ language: "English", level: "Fluent" }],
    certifications: [],
    links: [],
  } satisfies CvDoc,
  tailored: {
    headline: "Operations analyst · spreadsheet QA and workbook maintenance",
    summary:
      "Operations analyst with 6 years of experience checking and maintaining the Excel and Google Sheets workbooks that managers use every week. I check formulas and data before each report goes out and write clear guides for the people who use the files.",
    experience: [
      {
        company: "Northwind Logistics",
        title: "Operations Analyst",
        start: "2021",
        end: "Present",
        bullets: ["Checked formulas and data before each monthly report", "Maintained the weekly operations workbook used by 12 managers", "Wrote the team's spreadsheet guide", "Built Google Sheets dashboards for delivery times"],
      },
      {
        company: "Brightline Accounting",
        title: "Junior Financial Analyst",
        start: "2018",
        end: "2021",
        bullets: ["Found and corrected errors in client workbooks", "Prepared monthly reconciliations in Excel", "Presented results to clients in PowerPoint"],
      },
    ],
    education: [{ institution: "University of Leeds", degree: "BSc Accounting and Finance", year: "2018" }],
    skills: ["Data validation", "Excel", "Google Sheets", "Documentation", "Pivot tables", "PowerPoint"],
    languages: [{ language: "English", level: "Fluent" }],
    certifications: [],
    links: [],
  } satisfies CvDoc,
  message:
    "Hello, I am applying for the Spreadsheet QA & Workbook Maintenance Evaluator role. For 6 years I have maintained Excel and Google Sheets workbooks that managers use every week, and checking formulas and data before each report is a core part of my work. I have also found and corrected errors in client workbooks and wrote a spreadsheet guide for my team, so structured written feedback is familiar to me. My English is fluent. Thank you for considering my application.",
};

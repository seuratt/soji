import { describe, expect, it } from "vitest";
import { unclosedQuoteLine } from "@/lib/app/csv-parse";
import { dedupeImport } from "./applications-import";

const r = (title: string, company: string | null) => ({ title, company, status: "applied", appliedAt: null, url: null, notes: null });

describe("Importar candidaturas (APP-520 QA M2/M3)", () => {
  it("dedupes within the file like the server (title + company, case and spaces ignored)", () => {
    const out = dedupeImport([r("AI Trainer", "Outlier"), r("ai trainer ", "OUTLIER"), r("AI Trainer", "Mercor"), r("Tutor", null), r("tutor", null)]);
    expect(out.rows.map((x) => `${x.title}|${x.company}`)).toEqual(["AI Trainer|Outlier", "AI Trainer|Mercor", "Tutor|null"]);
    expect(out.dupes).toBe(2);
  });

  it("finds the line of a quote that is never closed (escaped quotes are fine)", () => {
    expect(unclosedQuoteLine('title,company\n"A, b",Co\n"He said ""hi""",Co\n')).toBeNull();
    expect(unclosedQuoteLine('title,company,status\nok,Co,applied\n"broken quote,Co2,applied\nnext,Co3,applied\n')).toBe(3);
  });
});

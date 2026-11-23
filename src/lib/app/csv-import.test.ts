import { describe, expect, it } from "vitest";
import { mapStatus, readApplicationsCsv, readSessionsCsv } from "./csv-import";

describe("applications CSV", () => {
  it("reads a Huntr-style export", () => {
    const csv = "Job Title,Company Name,List,Date Applied,URL,Notes\nAI Trainer,Outlier,Applied,2026-10-02,https://outlier.ai/x,\"first, try\"\n,Ghost Co,Applied,,,\nRater,Appen,Interview,02/11/2026,not a link,";
    const r = readApplicationsCsv(csv);
    expect(r.skipped).toBe(1);
    expect(r.rows).toEqual([
      { title: "AI Trainer", company: "Outlier", status: "APPLIED", appliedAt: "2026-10-02", url: "https://outlier.ai/x", notes: "first, try" },
      { title: "Rater", company: "Appen", status: "INTERVIEW", appliedAt: expect.any(String), url: null, notes: null },
    ]);
  });
  it("reads a Portuguese home-made sheet", () => {
    const r = readApplicationsCsv("Vaga;Empresa;Estado\nTradutor;Mercor;Candidatei-me\n");
    expect(r.rows[0]).toMatchObject({ title: "Tradutor", company: "Mercor", status: "APPLIED" });
  });
  it("maps Teal / Simplify statuses", () => {
    expect(mapStatus("Bookmarked")).toBe("SAVED");
    expect(mapStatus("Interviewing")).toBe("INTERVIEW");
    expect(mapStatus("Negotiating")).toBe("OFFER");
    expect(mapStatus("Not Selected")).toBe("REJECTED");
    expect(mapStatus("I Withdrew")).toBe("WITHDRAWN");
    expect(mapStatus("Accepted")).toBe("WORKING");
    expect(mapStatus("Screen")).toBe("INTERVIEW");
    expect(mapStatus("")).toBe("SAVED");
  });
});

describe("sessions CSV", () => {
  it("reads hours in several formats and skips bad rows", () => {
    const r = readSessionsCsv("Date,Platform,Hours,Note\n2026-11-02,Outlier,2h30,rating\n2026-11-03,Outlier,1.5,\n,Appen,2,\n2026-11-04,Appen,30,");
    expect(r.rows).toEqual([
      { date: "2026-11-02", platform: "Outlier", minutes: 150, note: "rating" },
      { date: "2026-11-03", platform: "Outlier", minutes: 90, note: null },
    ]);
    expect(r.skipped).toBe(2);
  });
  it("a minutes column is read as minutes", () => {
    expect(readSessionsCsv("data,plataforma,minutos\n2026-11-02,Mercor,95").rows[0]).toMatchObject({ minutes: 95 });
  });
});

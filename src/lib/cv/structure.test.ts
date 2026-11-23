import { describe, expect, it } from "vitest";
import { parseCvStructure } from "./structure";
import * as T from "./__fixtures__/texts";

describe("parseCvStructure", () => {
  it("reads roles, dates, bullets, education and skills of a clean CV", () => {
    const s = parseCvStructure(T.CLEAN_EN);
    expect(s.name).toBe("Alex Morgan");
    expect(s.summary).toMatch(/^Registered nurse/);
    expect(s.experience).toHaveLength(2);
    expect(s.experience[0]).toMatchObject({ title: "Clinical Reviewer", company: "Example Health AI", start: "2022", end: "Present" });
    expect(s.experience[0].bullets).toHaveLength(3);
    expect(s.experience[1]).toMatchObject({ title: "Staff Nurse", company: "Example Hospital" });
    expect(s.education[0]).toMatchObject({ degree: "BSc Nursing", institution: "University of Example", year: "2016" });
    expect(s.skills).toContain("annotation");
    expect(s.confidence).toBe("high");
  });

  it("keeps a title and company that share the date line", () => {
    const s = parseCvStructure("Jo Smith\n\nExperience\nProduct Designer | Acme Ltd  Mar 2021 - Present\n- Designed the onboarding flow for 3 products and tested it with users\n- Led the design system work across two teams\n\nSkills\nFigma, Research");
    expect(s.experience[0]).toMatchObject({ title: "Product Designer", company: "Acme Ltd", start: "Mar 2021", end: "Present" });
    expect(s.experience[0].bullets).toHaveLength(2);
  });

  it("joins a bullet that wraps onto the next line", () => {
    const s = parseCvStructure("Jo Smith\n\nExperience\nAnalyst, Acme\n2020 - 2022\n- Reviewed the weekly reports and wrote a short summary for\n  the finance team every Monday morning\n- Cleaned the data sets used by the whole department");
    expect(s.experience[0].bullets).toHaveLength(2);
    expect(s.experience[0].bullets[0]).toMatch(/for the finance team/);
  });

  it("does not take a projects section for jobs, and never invents anything", () => {
    const s = parseCvStructure("Jo Smith\n\nExperience\nAnalyst, Acme\n2020 - 2022\n- Reviewed the weekly reports for the whole finance team\n\nSelected Projects\nCity Dashboard\n2023 - 2024\n- Built a public dashboard for the city council data\n");
    expect(s.experience).toHaveLength(1);
    const empty = parseCvStructure("Just some words without any structure at all");
    expect(empty.experience).toEqual([]);
    expect(empty.confidence).toBe("low");
  });

  it("reads a Portuguese CV", () => {
    const s = parseCvStructure(T.PT_PHOTO_CPF);
    expect(s.experience[0]).toMatchObject({ title: "Enfermeiro", company: "Hospital Exemplo", start: "2015", end: "2024" });
    expect(s.education[0].degree).toMatch(/Licenciatura/);
  });
});

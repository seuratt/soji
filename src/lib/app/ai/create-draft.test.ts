import { describe, expect, it } from "vitest";
import { AI_UI_COPY } from "@/lib/app/copy-ai-ui";
import { validateCvCreate } from "@/lib/app/cv-ai/core";
import type { CvDoc } from "@/lib/cv/render";
import { draftAnswers, draftFromPrefill, MONTH_RE, toMonth, type CreateDraft } from "./create-draft";

const EMPTY = { headline: "", summary: "", experience: [], education: [], skills: [], languages: [], certifications: [], links: [] } as unknown as CvDoc;
const draft: CreateDraft = {
  targetRole: "Assistente de loja",
  years: "2",
  exps: [{ company: "Loja Azul", title: "Assistente de loja", start: "01/2022", end: "03/2024", did: "Atendia clientes na loja\nOrganizava o stock", results: "" }],
  edus: [{ school: "Escola Secundária de Camões", course: "Ensino secundário", year: "2019" }],
  skills: "Excel, atendimento ao cliente",
  languages: "Português nativo",
};
const faithful = {
  cv: {
    headline: "Assistente de loja",
    summary: "Assistente de loja com experiência em atendimento ao cliente.",
    experience: [{ company: "Loja Azul", title: "Assistente de loja", location: "", start: "01/2022", end: "03/2024", bullets: ["Atendia clientes na loja", "Organizava o stock"] }],
    education: [{ institution: "Escola Secundária de Camões", degree: "Ensino secundário", year: "2019" }],
    skills: ["Excel"],
    languages: [],
    certifications: [],
    links: [],
  },
  questions: [],
  notes: [],
  injectionSuspected: false,
};

describe("APP-558 · Criar o meu CV answers", () => {
  it("QA B1: a faithful result to the UI's own structured answers passes the server's CREATE check", () => {
    for (const l of ["pt", "en", "es"] as const) {
      const v = validateCvCreate(faithful, EMPTY, draftAnswers(draft, AI_UI_COPY[l]));
      expect(v.ok ? [] : v.issues, l).toEqual([]);
    }
  });
  it("Lead 8: one month format; profile dates become MM/AAAA, anything else is left empty for the person to write", () => {
    expect(toMonth("2022-01")).toBe("01/2022");
    expect(toMonth("03/2021")).toBe("03/2021");
    expect(toMonth("Present")).toBe("");
    expect(MONTH_RE.test("13/2021")).toBe(false);
    const d = draftFromPrefill({ targetRole: "", experience: [{ company: "A", title: "B", start: "2020-05", end: "Atual", did: "" }], education: [], skills: "", languages: "" });
    expect(d.exps[0]).toMatchObject({ start: "05/2020", end: "" });
  });
  it("the dates are sent exactly as typed", () => {
    const a = draftAnswers(draft, AI_UI_COPY.pt);
    expect(a.experiences[0]).toMatchObject({ company: "Loja Azul", title: "Assistente de loja", start: "01/2022", end: "03/2024" });
    expect(a.languages).toEqual([{ name: "Português", level: "nativo" }]);
    expect(a.skills).toEqual(["Excel", "atendimento ao cliente"]);
  });
});

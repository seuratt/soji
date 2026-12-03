import { describe, expect, it } from "vitest";
import { AI_UI_COPY } from "@/lib/app/copy-ai-ui";
import { validateCvCreate } from "@/lib/app/cv-ai/core";
import type { CvDoc } from "@/lib/cv/render";
import { draftAnswers, draftFromPrefill, formatMonthInput, MONTH_RE, toMonth, type CreateDraft } from "./create-draft";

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
  it("QA R2-I1: digits typed on a phone keypad become MM/AAAA; 3/2021, 03-2021 and 032021 all end as 03/2021", () => {
    const typed = (keys: string) => [...keys].reduce((v, k) => formatMonthInput(v + k), "");
    expect(typed("032021")).toBe("03/2021");
    expect(typed("03")).toBe("03");
    expect(typed("032")).toBe("03/2");
    expect(typed("92024")).toBe("09/2024");
    expect(formatMonthInput("032021", true)).toBe("03/2021");
    expect(formatMonthInput("3/2021", true)).toBe("03/2021");
    expect(formatMonthInput("03-2021", true)).toBe("03/2021");
    expect(formatMonthInput("03.2021", true)).toBe("03/2021");
    expect(formatMonthInput(" 0 3 2 0 2 1 9 9", true)).toBe("03/2021");
    expect(MONTH_RE.test(formatMonthInput("3/2021", true))).toBe(true);
    // Sent normalised, whatever the person typed.
    const d = { ...draft, exps: [{ ...draft.exps[0]!, start: "3/2022", end: "032024" }] };
    expect(draftAnswers(d, AI_UI_COPY.pt).experiences[0]).toMatchObject({ start: "03/2022", end: "03/2024" });
  });
});

import { describe, expect, it } from "vitest";
import { fitWhyTexts } from "./fit-why";
import { JOBS_COPY } from "./copy-jobs";
import { WIZARD_V2_COPY } from "./copy-wizard-v2";

const c = JOBS_COPY.pt.v2.panel;
const labels = { areaLevels: WIZARD_V2_COPY.pt.areas.levels, seniority: WIZARD_V2_COPY.pt.seniority.options, roles: { rlhf: "Treino de IA · RLHF" } };

describe("Porque te serve (APP-551)", () => {
  it("names the parts that counted: profession, skills, level; then the engine's factors, without repeats", () => {
    const out = fitWhyTexts({ label: { from: "profession", text: "Product Designer" }, skills: ["Figma", "React"], level: "lead" }, ["aberta a todo o mundo"], c, labels);
    expect(out).toEqual(["É a tua profissão: Product Designer", "Pede competências que tens: Figma, React", "O nível do título está perto do teu (líder ou gestor)", "aberta a todo o mundo"]);
  });
  it("an area with its level; a chosen kind of work once (not again from the engine)", () => {
    const out = fitWhyTexts({ label: { from: "area", text: "Programador web", level: "adv" }, type: "rlhf", skills: [] }, ["Treino de IA · RLHF"], c, labels);
    expect(out).toEqual(["Usa a tua área Programador web (avançado)", "É o tipo de trabalho que escolheste: Treino de IA · RLHF"]);
  });
  it("nothing that did not count; at most 4", () => {
    expect(fitWhyTexts(null, [], c, labels)).toEqual([]);
    expect(fitWhyTexts({ label: { from: "title", text: "Design Engineer" }, skills: ["A"], level: "senior" }, ["x", "y", "z"], c, labels)).toHaveLength(4);
  });
});

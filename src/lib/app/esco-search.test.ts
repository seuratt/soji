import { readFileSync } from "node:fs";
import { join } from "node:path";
import { gunzipSync } from "node:zlib";
import { describe, expect, it } from "vitest";
import { ESCO_ATTRIBUTION, buildIndex, byIds, escoLocale, fold, search, suggestSkills, type EscoFile } from "./esco-search";

const U = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const fixture: EscoFile = {
  version: "test",
  occupations: [
    [U(1), "2166", "Designer gráfico/Designer gráfica", "graphic designer", "diseñador gráfico", "visual designer"],
    [U(2), "2512", "Programador de software", "software developer", "desarrollador de software", "software engineer | coder"],
    [U(3), "1213", "Gestor de produto", "product manager", "gestor de producto", "product owner"],
  ],
  skills: [
    [U(10), "s", "liderar equipas", "lead a team", "liderar equipos", "team leadership"],
    [U(11), "s", "utilizar software de design", "use design software", "utilizar software de diseño", ""],
    [U(12), "k", "história da arte", "art history", "historia del arte", ""],
    [U(13), "s", "programação JavaScript", "JavaScript", "programación JavaScript", "JS"],
    [U(14), "s", "gestão de equipas", "manage teams", "gestión de equipos", ""],
  ],
  rel: { "0": [[1], [2, 0]], "2": [[0, 4], [1]] },
};
const ix = buildIndex(fixture);

describe("ESCO search (APP-550)", () => {
  it("folds case and accents", () => {
    expect(fold("  Gestão  de PRODUTO ")).toBe("gestao de produto");
  });
  it("ranks a prefix in the person's language first, then other languages, then alternative labels", () => {
    expect(search(ix, "occupation", "gest", "pt").map((x) => x.id)).toEqual([U(3)]);
    expect(search(ix, "occupation", "software dev", "pt")[0].id).toBe(U(2));
    expect(search(ix, "occupation", "product owner", "pt")[0].id).toBe(U(3));
    expect(search(ix, "occupation", "designer", "es")[0]).toMatchObject({ id: U(1), label: "diseñador gráfico", en: "graphic designer" });
  });
  it("matches every word when the phrase is not contiguous (stop words ignored)", () => {
    expect(search(ix, "skill", "gestão equipas", "pt").map((x) => x.id)).toContain(U(14));
  });
  it("needs at least 2 letters and marks knowledge items", () => {
    expect(search(ix, "skill", "a", "pt")).toEqual([]);
    expect(search(ix, "skill", "arte", "pt")[0]).toMatchObject({ id: U(12), knowledge: true });
  });
  it("labels saved ids in the person's language and skips unknown ones", () => {
    expect(byIds(ix, "occupation", [U(3), "nope"], "es").map((x) => x.label)).toEqual(["gestor de producto"]);
  });
  it("suggests skills from occupations: essential (2) + optional (1) summed, shared first, chosen left out", () => {
    const s = suggestSkills(ix, [U(1), U(3)], [], "pt");
    // U(10): optional for designer (1) + essential for PM (2) = 3; U(11): 2 + 1 = 3; U(14): 2; U(12): 1 (knowledge).
    expect(s.map((x) => x.id)).toEqual([U(10), U(11), U(14), U(12)]);
    expect(suggestSkills(ix, [U(3)], ["Lead a team"], "pt").map((x) => x.id)).not.toContain(U(10));
  });
  it("attribution exists in pt, en and es; unknown locales fall back to English", () => {
    expect(ESCO_ATTRIBUTION.pt).toMatch(/ESCO da Comissão Europeia/);
    expect(escoLocale("fr")).toBe("en");
  });
  it("the shipped dataset has ESCO v1.2.1 sizes and finds real labels fast", () => {
    const file = JSON.parse(gunzipSync(readFileSync(join(__dirname, "../../../data/esco-derived/esco.json.gz"))).toString("utf8")) as EscoFile;
    expect(file.occupations).toHaveLength(3039);
    expect(file.skills).toHaveLength(13939);
    const real = buildIndex(file);
    const t = performance.now();
    expect(search(real, "occupation", "desarrollador web", "es")[0].label).toMatch(/^desarrollador web/);
    expect(search(real, "skill", "liderança", "pt").length).toBeGreaterThan(0);
    expect(performance.now() - t).toBeLessThan(200);
  });
});

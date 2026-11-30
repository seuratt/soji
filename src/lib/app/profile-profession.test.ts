import { describe, expect, it } from "vitest";
import { MAX_AREAS, areaRoleSlugs, asAreas, occupationIds, professionScoringText } from "./profile-profession";
import { profileToPrefs } from "./match-adapter";

const ID = "8a7f0e7b-3c41-4f3e-9b1a-0f6c2a5d9e11";
const ID2 = "1b2c3d4e-5f60-4718-8a9b-0c1d2e3f4a5b";

describe("Detailed profile (APP-550)", () => {
  it("cleans areas: trims, defaults the level, keeps ESCO ids only when valid, no repeats, at most 5", () => {
    const out = asAreas([
      { label: "  Gestão de produto ", level: "adv", kind: "o", esco: ID, en: "product manager" },
      { label: "gestão de produto", level: "basic" },
      { label: "Liderança", level: "weird", kind: "s", esco: "not-an-id" },
      { label: "" },
      "x",
      ...Array.from({ length: 6 }, (_, i) => ({ label: `Área ${i}` })),
    ]);
    expect(out[0]).toEqual({ label: "Gestão de produto", level: "adv", kind: "o", esco: ID, en: "product manager" });
    expect(out[1]).toEqual({ label: "Liderança", level: "mid", kind: "free" });
    expect(out).toHaveLength(MAX_AREAS);
    expect(asAreas(null)).toEqual([]);
  });
  it("occupation ids come from the profession and the occupation areas only", () => {
    expect(occupationIds(ID, [{ label: "a", level: "mid", kind: "o", esco: ID2 }, { label: "b", level: "mid", kind: "s", esco: ID }])).toEqual([ID, ID2]);
    expect(occupationIds(null, [])).toEqual([]);
  });
  it("matching text: profession counts twice, each area once, with English labels", () => {
    const t = professionScoringText("Designer de produto", "product designer", [{ label: "Liderança de equipas", level: "mid", kind: "s", esco: ID, en: "lead a team" }]);
    expect(t.split("\n")).toEqual(["Designer de produto", "product designer", "Designer de produto", "product designer", "Liderança de equipas", "lead a team"]);
    expect(professionScoringText(null, null, [])).toBe("");
  });
  it("areas open other functions: design, software, management (pt/en/es), nothing for unknown words", () => {
    expect(areaRoleSlugs(["Product Designer"])).toEqual(["design"]);
    expect(areaRoleSlugs(["Desenvolvimento front-end"])).toEqual(["software_it"]);
    expect(areaRoleSlugs(["Liderança de equipas", "Gestión de producto"])).toEqual(["operations"]);
    expect(areaRoleSlugs(["Tradução técnica", "Customer support"]).sort()).toEqual(["language", "support"]);
    expect(areaRoleSlugs(["Cerâmica", null, ""])).toEqual([]);
  });
  it("the matching prefs take the roles implied by the profession and the areas", () => {
    const base = { targetRoles: ["design"], targetField: null, country: "PT", workAuth: [], languages: [{ code: "en", level: "C1" }], hoursPerWeek: 20, minHourlyUsd: null };
    const without = profileToPrefs(base)!;
    const withAreas = profileToPrefs({ ...base, profession: "Product Designer", secondaryAreas: [{ label: "Desenvolvimento front-end", level: "basic" }, { label: "Liderança de equipas", level: "mid" }] })!;
    expect(without.prefs.roleTypes).toEqual(["design"]);
    // V9 QA I4: leadership is a modifier (lead titles within the person's functions), it opens no business/finance roles.
    expect([...withAreas.prefs.roleTypes].sort()).toEqual(["design", "software_it"]);
    // A profession alone is enough for the engine to have a role to match.
    expect(profileToPrefs({ ...base, targetRoles: [], profession: "Programador de software" })?.prefs.roleTypes).toEqual(["software_it"]);
  });
});

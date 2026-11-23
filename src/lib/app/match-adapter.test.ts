import { describe, expect, it } from "vitest";
import { profileToPrefs, type ProfileForMatch } from "./match-adapter";

const base: ProfileForMatch = { targetRoles: [], targetField: null, country: null, workAuth: [], languages: [], hoursPerWeek: null, minHourlyUsd: null };

describe("profileToPrefs", () => {
  it("needs at least one target role", () => {
    expect(profileToPrefs(base)).toBeNull();
  });
  it("maps a typical profile to the engine's inputs", () => {
    const r = profileToPrefs({
      ...base,
      targetRoles: ["rlhf", "language"],
      targetField: "languages_translation",
      country: "PT",
      workAuth: [{ country: "BR", status: "citizen" }],
      languages: [{ code: "pt", level: "native" }, { code: "en", level: "C1" }, { code: "ja", level: "A2" }],
      hoursPerWeek: 20,
      minHourlyUsd: 22,
    })!;
    expect(r.targetField).toBe("languages_translation");
    expect(r.prefs).toMatchObject({ goal: "ai_training", roleTypes: ["rlhf", "language"], countries: ["PT", "BR"], languages: ["pt", "en", "other"], englishLevel: "fluent", hoursBand: "20_40", payFloorBand: "20" });
  });
  it("mixed AI + remote roles → both; no country → worldwide; unknown field → other_expert", () => {
    const r = profileToPrefs({ ...base, targetRoles: ["annotation", "support"], targetField: "nope" })!;
    expect(r.prefs.goal).toBe("both");
    expect(r.prefs.countries).toEqual(["WW"]);
    expect(r.targetField).toBe("other_expert");
  });
});

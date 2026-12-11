import { describe, expect, it } from "vitest";
import { cleanEntryTitle, needsEntrySetup, profileIsEmpty, validateEntryAnswers } from "./entry-setup";

describe("profileIsEmpty", () => {
  it("is empty without a profile or with only blanks", () => {
    expect(profileIsEmpty(null)).toBe(true);
    expect(profileIsEmpty({ country: " ", targetRoles: [], targetTitles: null, profession: "" })).toBe(true);
  });
  it("is not empty with any usable answer", () => {
    expect(profileIsEmpty({ country: "PT" })).toBe(false);
    expect(profileIsEmpty({ targetRoles: ["translator"] })).toBe(false);
    expect(profileIsEmpty({ targetTitles: ["Designer"] })).toBe(false);
    expect(profileIsEmpty({ profession: "Nurse" })).toBe(false);
  });
});

describe("needsEntrySetup", () => {
  const empty = { country: null, targetRoles: [] };
  it("only for the entry job and an empty profile", () => {
    expect(needsEntrySetup({ entryJobSlug: "a-1", jobSlug: "a-1", profile: empty })).toBe(true);
    expect(needsEntrySetup({ entryJobSlug: "a-1", jobSlug: "b-2", profile: empty })).toBe(false);
    expect(needsEntrySetup({ entryJobSlug: null, jobSlug: "a-1", profile: empty })).toBe(false);
    expect(needsEntrySetup({ entryJobSlug: "a-1", jobSlug: "a-1", profile: { country: "PT" } })).toBe(false);
  });
});

describe("answers", () => {
  it("cleans and caps the title", () => {
    expect(cleanEntryTitle("  Data   analyst ")).toBe("Data analyst");
    expect(cleanEntryTitle("x")).toBeNull();
    expect(cleanEntryTitle("a".repeat(100))?.length).toBe(60);
  });
  it("validates both answers", () => {
    const ok = new Set(["PT", "ES"]);
    expect(validateEntryAnswers({ country: "pt", title: "Nurse" }, ok)).toEqual({});
    expect(validateEntryAnswers({ country: "", title: "" }, ok)).toEqual({ country: true, title: true });
    expect(validateEntryAnswers({ country: "XX", title: "Nurse" }, ok)).toEqual({ country: true });
  });
});

import { entryJobRef } from "./preparation";

describe("entryJobRef (site links to App job refs)", () => {
  it("maps the site's world-<slug> to world:<slug>", () => {
    expect(entryJobRef("world-service-technician-i-serve-robotics-3a5a00")).toBe("world:service-technician-i-serve-robotics-3a5a00");
  });
  it("keeps prefixed refs and plain SOJI slugs, drops junk", () => {
    expect(entryJobRef("world:abc-1")).toBe("world:abc-1");
    expect(entryJobRef("tech:acme-dev")).toBe("tech:acme-dev");
    expect(entryJobRef("english-language-expert-nigeria")).toBe("english-language-expert-nigeria");
    expect(entryJobRef("Bad Slug!")).toBeNull();
    expect(entryJobRef(undefined)).toBeNull();
  });
});

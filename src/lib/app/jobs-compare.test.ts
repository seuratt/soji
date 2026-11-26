import { describe, expect, it } from "vitest";
import { COMPARE_MAX, isCompareSlug, parseCompare, toggleCompare, writeCompare } from "./jobs-compare";

const p = (s: string) => new URLSearchParams(s);

describe("parseCompare (APP-518)", () => {
  it("reads up to 3 slugs in URL order", () => {
    expect(parseCompare(p("cmp=a,b,c"))).toEqual(["a", "b", "c"]);
    expect(parseCompare(p("cmp=a,b,c,d"))).toHaveLength(COMPARE_MAX);
  });
  it("drops repeats, blanks and malformed slugs", () => {
    expect(parseCompare(p("cmp=a,,a, b ,../x,javascript:alert(1),//evil"))).toEqual(["a", "b"]);
  });
  it("keeps Tech & Startups slugs", () => {
    expect(parseCompare(p("cmp=tech:senior-pm-2d8783,mercor-red-teamer"))).toEqual(["tech:senior-pm-2d8783", "mercor-red-teamer"]);
  });
  it("drops slugs that are not in the list", () => {
    expect(parseCompare(p("cmp=a,gone,b"), (s) => s !== "gone")).toEqual(["a", "b"]);
  });
  it("is empty without the parameter", () => {
    expect(parseCompare(p("view=all"))).toEqual([]);
  });
  it("rejects a slug longer than the database allows", () => {
    expect(isCompareSlug("a".repeat(192))).toBe(false);
    expect(isCompareSlug("a".repeat(191))).toBe(true);
  });
});

describe("toggleCompare", () => {
  it("adds and removes", () => {
    expect(toggleCompare(["a"], "b", true)).toEqual(["a", "b"]);
    expect(toggleCompare(["a", "b"], "a", false)).toEqual(["b"]);
  });
  it("refuses a 4th role and repeated toggles", () => {
    expect(toggleCompare(["a", "b", "c"], "d", true)).toEqual(["a", "b", "c"]);
    expect(toggleCompare(["a"], "a", true)).toEqual(["a"]);
    expect(toggleCompare(["a"], "z", false)).toEqual(["a"]);
  });
});

describe("writeCompare", () => {
  it("keeps the other parameters and stays readable", () => {
    expect(writeCompare("view=all&q=qa&job=x", ["a", "tech:b"])).toBe("view=all&q=qa&job=x&cmp=a,tech:b");
  });
  it("removes cmp when empty", () => {
    expect(writeCompare("cmp=a&view=all", [])).toBe("view=all");
    expect(writeCompare("cmp=a", [])).toBe("");
  });
  it("cleans what it writes", () => {
    expect(writeCompare("", ["a", "a", "../x", "b", "c", "d"])).toBe("cmp=a,b,c");
  });
});

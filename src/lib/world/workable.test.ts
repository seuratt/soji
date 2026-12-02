import { describe, expect, it } from "vitest";
import { wkDescription, wkGroupId, wkPlace, wkRole, wkWorkMode } from "./workable";
import { wkItem } from "./workable.fixture";

describe("Workable mapping", () => {
  it("reads work modes", () => {
    expect(wkWorkMode("remote")).toBe("remote");
    expect(wkWorkMode("hybrid")).toBe("hybrid");
    expect(wkWorkMode("on_site")).toBe("onsite");
    expect(wkWorkMode(null)).toBe("onsite");
  });

  it("writes the place as city and country, with the country code", () => {
    expect(wkPlace(wkItem({ city: "Sines", country: "Portugal" }))).toEqual({ label: "Sines, Portugal", countries: ["PT"] });
    expect(wkPlace(wkItem({ country: "United Kingdom" }))).toEqual({ label: "United Kingdom", countries: ["GB"] });
  });

  it("builds a plain-text description with requirements, benefits, contract type and the source", () => {
    const d = wkDescription(wkItem());
    expect(d).toContain("Join our sales team");
    expect(d).toContain("• Own the full sales cycle.");
    expect(d).toContain("Requirements\n\n• 3+ years of B2B sales.");
    expect(d).toContain("Benefits\n\nRemote budget and stock options.");
    expect(d).toContain("• Employment type: Full-time");
    expect(d).toContain("Source: Jobs by Workable");
    expect(d).not.toContain("<");
  });

  it("gives per-country copies of one role the same id, and other roles another", () => {
    const id = (j: ReturnType<typeof wkItem>) => wkGroupId(j, wkDescription(j));
    const pt = wkItem({ id: "1", country: "Portugal" });
    const ee = wkItem({ id: "2", country: "Estonia" });
    expect(id(pt)).toBe(id(ee));
    expect(id(pt)).toMatch(/^workable:co-1:[0-9a-f]{24}$/);
    expect(id(wkItem({ id: "3", title: "VP of Marketing" }))).not.toBe(id(pt));
    expect(id(wkItem({ id: "4", workplace: "hybrid" }))).not.toBe(id(pt));
    expect(id(wkItem({ id: "5", text: "A different team and a different job." }))).not.toBe(id(pt));
    expect(id(wkItem({ id: "6", companyId: "co-2" }))).not.toBe(id(pt));
  });

  it("skips unpublished and unqualified rows", () => {
    expect(wkRole(wkItem({ state: "archived" }))).toBeNull();
    expect(wkRole(wkItem({ title: "Warehouse Associate" }))).toBeNull();
    const r = wkRole(wkItem({ city: "Lisbon", workplace: "hybrid" }))!;
    expect(r.primary).toMatchObject({ source: "workable", company: "Modash", location: "Lisbon, Portugal", countries: ["PT"], workMode: "hybrid", postedAt: "2026-11-29" });
  });
});

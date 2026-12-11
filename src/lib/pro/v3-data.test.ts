import { describe, expect, it } from "vitest";
import { defaultOrigin, fieldOfArea, modeOf, perDay, pickRoles, proPrice, techOpenTo } from "./v3-data";

describe("/pro v3 data", () => {
  it("per-day figures: month ÷ 30, year ÷ 365 and ÷ 12", () => {
    expect(perDay({ month: 2900, year: 29000 })).toEqual({ monthDay: 97, yearDay: 79, yearMonth: 2417 });
  });
  it("uses the regional price when the visitor qualifies", () => {
    expect(proPrice(false)).toEqual({ month: 2900, year: 29000 });
    expect(proPrice(true).month).toBeLessThan(2900);
  });
  it("default country: the visitor's when on the map, else the page language's", () => {
    expect(defaultOrigin("BR", "pt")).toBe("BR");
    expect(defaultOrigin("JP", "pt")).toBe("PT");
    expect(defaultOrigin(null, "en")).toBe("GB");
    expect(defaultOrigin(null, "hi")).toBe("IN");
  });
  it("work mode from the location text", () => {
    expect(modeOf("Remote · Worldwide")).toBe("remote");
    expect(modeOf("Lisbon (Hybrid)")).toBe("hybrid");
    expect(modeOf("Berlin")).toBe("onsite");
    expect(modeOf("Berlin", true)).toBe("remote");
  });
  it("tech roles: worldwide, named country, or remote for the region", () => {
    expect(techOpenTo({ countries: ["worldwide"], regions: ",WW,", location: "Remote" }, "PT")).toBe(true);
    expect(techOpenTo({ countries: ["PT"], regions: ",EU,", location: "Lisbon" }, "PT")).toBe(true);
    expect(techOpenTo({ countries: ["DE"], regions: ",EU,", location: "Remote, Europe" }, "PT")).toBe(true);
    expect(techOpenTo({ countries: ["DE"], regions: ",EU,", location: "Berlin" }, "PT")).toBe(false);
    expect(techOpenTo({ countries: ["US"], regions: ",NA,", location: "Remote, US" }, "PT")).toBe(false);
  });
  it("areas map to quiz fields", () => {
    expect(fieldOfArea("support")).toBe("support");
    expect(fieldOfArea("data")).toBe("data");
    expect(fieldOfArea("engineering")).toBe("tech");
  });
  it("picks up to n open roles per country and field, each once", () => {
    const r = (title: string, field: "tech" | "ai", open: string[]) => ({ title, company: "Co", place: "Remote", mode: "remote" as const, href: `/jobs/${title}`, field, openTo: (iso: string) => open.includes(iso) });
    const out = pickRoles([r("a", "tech", ["PT"]), r("a", "tech", ["PT"]), r("b", "tech", ["PT", "GB"]), r("c", "ai", ["GB"])], ["PT", "GB"], 2);
    expect(out.PT.tech.map((x) => x.title)).toEqual(["a", "b"]);
    expect(out.GB.tech.map((x) => x.title)).toEqual(["b"]);
    expect(out.GB.ai.map((x) => x.title)).toEqual(["c"]);
    expect(out.PT.ai).toEqual([]);
  });
});

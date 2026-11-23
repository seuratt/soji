import { describe, expect, it } from "vitest";
import { OPEN_DATA_COLUMNS, csvCell, jobsToCsv } from "./open-data";
import type { FeedItem } from "./feed";

const item = (over: Partial<FeedItem> = {}): FeedItem => ({
  id: "legal-expert",
  url: "https://hiring.sojistudio.com/jobs/legal-expert",
  markdownUrl: "https://hiring.sojistudio.com/feed/jobs/legal-expert.md",
  title: 'Legal "Expert", Contract Review',
  summary: "never exported",
  platform: "Mercor",
  platformUrl: "https://hiring.sojistudio.com/jobs/company/mercor",
  remote: true,
  location: "Worldwide",
  worldwide: true,
  eligibleCountries: [],
  contractType: "contract",
  pay: { min: 60, max: 80, currency: "USD", period: "hour" },
  fields: ["Law", "Finance"],
  languagesRequired: ["English"],
  postedAt: "2026-11-01T10:00:00.000Z",
  lastVerifiedAt: null,
  validThrough: null,
  ...over,
});

describe("open data CSV", () => {
  it("escapes quotes, commas and line breaks", () => {
    expect(csvCell('a "b", c')).toBe('"a ""b"", c"');
    expect(csvCell("two\nlines")).toBe('"two\nlines"');
    expect(csvCell("plain")).toBe("plain");
  });
  it("neutralizes spreadsheet formulas", () => {
    for (const s of ["=SUM(A1)", "+1+1", "-2+3", "@cmd", "\tx", "\rx"]) expect(csvCell(s).replace(/^"/, "").startsWith("'")).toBe(true);
    expect(csvCell(-5)).toBe("-5");
  });
  it("writes lists with | and keeps a | inside an item from splitting it", () => {
    expect(csvCell(["Law", "Finance"])).toBe("Law|Finance");
    expect(csvCell(["a|b", "c"])).toBe("a/b|c");
  });
  it("has one header and one row per role, with exactly the documented columns and no description text", () => {
    const csv = jobsToCsv([item(), item({ id: "b", pay: null, fields: [] })]);
    const lines = csv.trimEnd().split("\r\n");
    expect(lines).toHaveLength(3);
    expect(lines[0]).toBe(OPEN_DATA_COLUMNS.map((c) => c.name).join(","));
    expect(csv).not.toContain("never exported");
    expect(lines[1]).toContain('"Legal ""Expert"", Contract Review"');
    expect(lines[1]).toContain(",60,80,USD,hour,Law|Finance,English,");
    expect(lines[2]).toContain(",,,,,");
  });
  it("every column has a description", () => {
    for (const c of OPEN_DATA_COLUMNS) expect(c.description.length).toBeGreaterThan(10);
  });
});

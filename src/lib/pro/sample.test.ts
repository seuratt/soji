import { describe, expect, it } from "vitest";
import { pickSample } from "./sample";

const job = (slug: string, company: string, location: string, categories = ["admin-support"], remote = true) => ({ slug, company, location, remote, categories, title: slug });

describe("founder sample", () => {
  const jobs = [
    job("a", "Mercor", "Worldwide"),
    job("b", "Mercor", "United States"),
    job("c", "micro1", "India"),
    job("d", "Mercor", "Worldwide"),
    job("e", "Outlier", "Worldwide", ["legal"]),
    job("f", "Appen", "Worldwide", ["admin-support"], false),
  ];

  it("puts jobs open to the country first and never shows jobs closed to it", () => {
    const r = pickSample(jobs, "IN", null);
    expect(r[0]).toMatchObject({ slug: "c", reach: "country" });
    expect(r.map((x) => x.slug)).not.toContain("b");
    expect(r).toHaveLength(3);
  });

  it("mixes platforms before repeating one, and leaves out on-site roles", () => {
    expect(pickSample(jobs, "IN", null).map((x) => x.company)).toEqual(["micro1", "Mercor", "Outlier"]);
    expect(pickSample(jobs, null, null).map((x) => x.slug)).not.toContain("f");
  });

  it("filters by field", () => {
    expect(pickSample(jobs, "PT", "legal").map((x) => x.slug)).toEqual(["e"]);
  });
});

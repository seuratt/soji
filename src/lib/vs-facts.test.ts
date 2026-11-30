import { describe, expect, it } from "vitest";
import { vsFacts, vsPlatformsOf } from "./vs-facts";

describe("vs articles live data (P4)", () => {
  it("finds both platforms only in 'X vs Y' slugs", () => {
    expect(vsPlatformsOf("micro1-vs-mercor-which-platform-fits-your-profile").map((p) => p.id).sort()).toEqual(["mercor", "micro1"]);
    expect(vsPlatformsOf("alignerr-vs-mercor-which-fits-your-profile").map((p) => p.id).sort()).toEqual(["alignerr", "mercor"]);
    expect(vsPlatformsOf("is-mercor-legit")).toEqual([]);
    expect(vsPlatformsOf("remote-job-vs-freelance-which-fits-you")).toEqual([]);
  });
  it("counts only SOJI's own data and says when a platform is not listed", () => {
    const jobs = [
      { company: "Mercor", remote: true, worldwide: true },
      { company: "Mercor", remote: true, worldwide: false },
      { company: "Micro1", remote: true, worldwide: true },
    ];
    const rows = vsFacts(vsPlatformsOf("alignerr-vs-mercor-x"), jobs, { platforms: [{ name: "Mercor", stat: { median: 55, n: 12 } as never }] });
    expect(rows.find((r) => r.name === "Mercor")).toEqual({ name: "Mercor", listed: true, roles: 2, worldwide: 1, median: 55, n: 12 });
    expect(rows.find((r) => r.name === "Alignerr")?.listed).toBe(false);
  });
});

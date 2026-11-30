import { describe, expect, it } from "vitest";
import { platformFacts } from "./platform-facts";

const d = (s: string) => new Date(s);

describe("platform facts (P5)", () => {
  it("counts worldwide roles, top countries and the last check, for one platform only", () => {
    const jobs = [
      { company: "Micro1", location: "Worldwide", remote: true, verifiedAt: d("2026-11-20") },
      { company: "Micro1", location: "Brazil", remote: true, verifiedAt: d("2026-11-25") },
      { company: "Micro1", location: "Brazil, Mexico", remote: true, verifiedAt: null },
      { company: "Mercor", location: "United States", remote: true, verifiedAt: d("2026-11-26") },
    ];
    const f = platformFacts(jobs, "Micro1", "pt");
    expect(f.roles).toBe(3);
    expect(f.worldwide).toBe(1);
    expect(f.countries[0]).toEqual({ name: "Brasil", n: 2 });
    expect(f.lastChecked?.toISOString().slice(0, 10)).toBe("2026-11-25");
  });
});

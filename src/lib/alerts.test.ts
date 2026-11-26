import { describe, expect, it } from "vitest";
import { orderByReach, reachGroup } from "./alerts";

const job = (location: string, pay: number, remote = true) => ({ categories: [], salaryMin: pay, salaryMax: pay, location, remote });

describe("reach order for readers without a country", () => {
  it("groups worldwide, several countries, one country, on-site", () => {
    expect(reachGroup(job("Worldwide", 1))).toBe(0);
    expect(reachGroup(job("Brazil, Mexico", 1))).toBe(1);
    expect(reachGroup(job("Latin America", 1))).toBe(1);
    expect(reachGroup(job("United States", 1))).toBe(2);
    expect(reachGroup(job("Austin, Texas", 1, false))).toBe(3);
  });
  it("puts worldwide first and keeps the pay order inside each group", () => {
    const list = [job("United States", 300), job("Brazil, Mexico", 200), job("Worldwide", 90), job("United States", 150), job("Worldwide", 60), job("Europe", 40)];
    const out = orderByReach(list, (j) => j).map((j) => `${j.location}:${j.salaryMax}`);
    expect(out).toEqual(["Worldwide:90", "Worldwide:60", "Brazil, Mexico:200", "Europe:40", "United States:300", "United States:150"]);
  });
});

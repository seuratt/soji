import { describe, expect, it } from "vitest";
import { dedupeJobs, isStaleUnverified, openJobWhere, staleUnverifiedWhere } from "./jobs";
import { verifiedOn } from "./verified";

const now = new Date("2026-12-09T12:00:00Z");
const daysAgo = (n: number) => new Date(now.getTime() - n * 86_400_000);

describe("Mercor roles without a check for 7 days", () => {
  it("leave the lists: openJobWhere excludes them", () => {
    expect(openJobWhere(now).NOT).toEqual(staleUnverifiedWhere(now));
    const w = staleUnverifiedWhere(now);
    expect(w.company.in).toContain("Mercor");
    // The verified branch must exclude NULL, or SQL NOT(NULL) would drop fresh never-verified rows.
    expect(w.OR[1]).toEqual({ verifiedAt: { not: null, lt: daysAgo(7) } });
  });
  it("same rule in code", () => {
    expect(isStaleUnverified({ company: "Mercor", verifiedAt: daysAgo(8), createdAt: daysAgo(30) }, now)).toBe(true);
    expect(isStaleUnverified({ company: "Mercor", verifiedAt: daysAgo(6), createdAt: daysAgo(30) }, now)).toBe(false);
    expect(isStaleUnverified({ company: "Mercor", verifiedAt: null, createdAt: daysAgo(2) }, now)).toBe(false);
    expect(isStaleUnverified({ company: "Mercor", verifiedAt: null, createdAt: daysAgo(9) }, now)).toBe(true);
    expect(isStaleUnverified({ company: "Micro1", verifiedAt: daysAgo(20), createdAt: daysAgo(30) }, now)).toBe(false);
  });
});

describe("verifiedOn", () => {
  it("prints day before month, in every language", () => {
    expect(verifiedOn(new Date("2026-12-05T10:00:00Z"), "pt")).toBe("05/12");
    expect(verifiedOn(new Date("2026-12-05T10:00:00Z"), "en")).toBe("05/12");
    expect(verifiedOn("2026-12-05T10:00:00Z", "de")).toMatch(/^05\.12\.?$/);
    expect(verifiedOn(null, "pt")).toBeNull();
  });
});

describe("dedupeJobs", () => {
  const j = (id: string, referralUrl: string, enTitle = "Expert", location = "Worldwide", company = "Mercor") => ({ id, referralUrl, enTitle, location, company });
  it("keeps the first of two rows with the same link, or the same company, title and location", () => {
    const rows = [j("a", "u1"), j("b", "u1", "Other"), j("c", "u2"), j("d", "u3", "Expert", "Brazil"), j("e", "u4", "Expert", "Brazil", "Micro1")];
    // b: same link as a; c: same company, title and location as a. d and e are different roles.
    expect(dedupeJobs(rows).map((x) => x.id)).toEqual(["a", "d", "e"]);
  });
});

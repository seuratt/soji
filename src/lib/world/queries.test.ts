import { afterEach, describe, expect, it, vi } from "vitest";
import { ftWords, worldWhere } from "./queries";

describe("world word search (VPS scale)", () => {
  afterEach(() => vi.unstubAllEnvs());
  it("turns a query into required prefix words for the FULLTEXT index", () => {
    expect(ftWords("Senior Nurse")).toBe("+senior* +nurse*");
    expect(ftWords("data-engineer, Berlin!")).toBe("+data* +engineer* +berlin*");
    expect(ftWords("Pflegefachkraft (m/w/d)")).toBe("+pflegefachkraft*");
    expect(ftWords("QA")).toBeNull();
  });

  it("searches title or company through the index on the VPS, and falls back to a plain match for short terms", () => {
    vi.stubEnv("WORLD_DB_LIMIT_GB", "150");
    expect(worldWhere({ q: "nurse" })).toMatchObject({ AND: [{ OR: [{ title: { search: "+nurse*" } }, { company: { search: "+nurse*" } }] }] });
    expect(worldWhere({ q: "UX" })).toMatchObject({ AND: [{ OR: [{ title: { contains: "UX" } }, { company: { contains: "UX" } }] }] });
    expect(worldWhere({ q: "" })).not.toHaveProperty("AND");
    expect(worldWhere({ q: "", loc: "Lisbon" })).toMatchObject({ AND: [{ location: { search: "+lisbon*" } }] });
  });

  it("keeps the plain match on the shared-hosting database (no FULLTEXT index there)", () => {
    expect(worldWhere({ q: "nurse", loc: "Lisbon" })).toMatchObject({ AND: [{ OR: [{ title: { contains: "nurse" } }, { company: { contains: "nurse" } }] }, { location: { contains: "Lisbon" } }] });
  });
});
